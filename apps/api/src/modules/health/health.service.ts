/**
 * HealthScoreService — computes the four-component financial health score.
 *
 * Weights (per CLAUDE.md):
 *   - Budget discipline:   30
 *   - Halal compliance:    30
 *   - Savings rate:        25
 *   - Zakat readiness:     15
 *
 * Each component is on a 0..100 scale. Total is the weighted average.
 *
 * Tip is picked from one of three branches based on the lowest component.
 */
import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ZakatService } from '../zakat/zakat.service';

export interface HealthComponent {
  key: 'budget_discipline' | 'halal_compliance' | 'savings_rate' | 'zakat_readiness';
  weight: number;
  value: number;
  rationale: string;
}

export interface HealthScoreResult {
  userId: string;
  asOf: string;
  total: number;
  components: HealthComponent[];
  tip: string;
}

@Injectable()
export class HealthScoreService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly zakat: ZakatService,
  ) {}

  async compute(userId: string): Promise<HealthScoreResult> {
    const now = new Date();
    const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

    // ── Budget discipline ─────────────────────────────────────────────────
    const budgets = await this.prisma.budget.findMany({ where: { userId, month: monthKey } });
    let budgetValue = 100;
    let budgetRationale = 'No budgets set this month.';
    if (budgets.length > 0) {
      const spendByCat = await this.prisma.transaction.groupBy({
        by: ['category'],
        where: {
          userId,
          type: 'spend',
          date: { gte: monthStart, lt: monthEnd },
          category: { in: budgets.map((b) => b.category) },
        },
        _sum: { amountMillimes: true },
      });
      const spendMap = new Map<string, bigint>();
      for (const row of spendByCat) spendMap.set(row.category, row._sum.amountMillimes ?? 0n);

      let scoreSum = 0;
      let overCount = 0;
      for (const b of budgets) {
        const spent = Number(spendMap.get(b.category) ?? 0n);
        const limit = Number(b.limitMillimes);
        if (limit === 0) continue;
        const ratio = spent / limit;
        const cmpScore = Math.max(0, Math.min(100, Math.round((1 - ratio) * 100)));
        scoreSum += cmpScore;
        if (ratio > 1) overCount += 1;
      }
      budgetValue = Math.round(scoreSum / budgets.length);
      budgetRationale =
        overCount === 0
          ? `On track across all ${budgets.length} budget(s).`
          : `${overCount} of ${budgets.length} budget(s) exceeded this month.`;
    }

    // ── Halal compliance ──────────────────────────────────────────────────
    const statusBreakdown = await this.prisma.transaction.groupBy({
      by: ['halalStatus'],
      where: {
        userId,
        type: 'spend',
        date: { gte: monthStart, lt: monthEnd },
      },
      _sum: { amountMillimes: true },
    });
    let spentHalal = 0n;
    let spentHaram = 0n;
    let spentDoubtful = 0n;
    for (const row of statusBreakdown) {
      const v = row._sum.amountMillimes ?? 0n;
      if (row.halalStatus === 'halal') spentHalal = v;
      else if (row.halalStatus === 'haram') spentHaram = v;
      else if (row.halalStatus === 'doubtful') spentDoubtful = v;
    }
    const totalSpend = spentHalal + spentHaram + spentDoubtful;
    let halalValue: number;
    let halalRationale: string;
    if (totalSpend === 0n) {
      halalValue = 100;
      halalRationale = 'No spend recorded this month.';
    } else {
      const total = Number(totalSpend);
      const halalShare = Number(spentHalal) / total;
      const doubtfulShare = Number(spentDoubtful) / total;
      const haramShare = Number(spentHaram) / total;
      const value = halalShare * 100 + doubtfulShare * 50 - haramShare * 50;
      halalValue = Math.max(0, Math.min(100, Math.round(value)));
      halalRationale = `Halal share: ${(halalShare * 100).toFixed(0)}%, doubtful: ${(doubtfulShare * 100).toFixed(0)}%, haram: ${(haramShare * 100).toFixed(0)}%.`;
    }

    // ── Savings rate ──────────────────────────────────────────────────────
    const incomeAgg = await this.prisma.transaction.aggregate({
      where: {
        userId,
        type: 'income',
        date: { gte: monthStart, lt: monthEnd },
      },
      _sum: { amountMillimes: true },
    });
    const spendAgg = await this.prisma.transaction.aggregate({
      where: {
        userId,
        type: 'spend',
        date: { gte: monthStart, lt: monthEnd },
      },
      _sum: { amountMillimes: true },
    });
    const income = Number(incomeAgg._sum.amountMillimes ?? 0n);
    const spend = Number(spendAgg._sum.amountMillimes ?? 0n);
    let savingsValue: number;
    let savingsRationale: string;
    if (income <= 0) {
      savingsValue = 0;
      savingsRationale = 'No income recorded this month.';
    } else {
      const rate = (income - spend) / income;
      // Cap savings rate scoring: 30% rate → 100, 0% → 0, negative → 0.
      savingsValue = Math.max(0, Math.min(100, Math.round((rate / 0.3) * 100)));
      savingsRationale = `Savings rate: ${(rate * 100).toFixed(0)}% (income ${(income / 1000).toFixed(0)} DT, spend ${(spend / 1000).toFixed(0)} DT).`;
    }

    // ── Zakat readiness ───────────────────────────────────────────────────
    const z = await this.zakat.getState(userId);
    let zakatValue = 50;
    let zakatRationale = 'Zakat is not yet due.';
    if (!z.nisabReachedAt) {
      zakatValue = 50;
      zakatRationale = 'Nisab threshold not reached yet — track assets to begin haul.';
    } else if (z.haulComplete) {
      zakatValue = z.zakatDueMillimes > 0n ? 60 : 90;
      zakatRationale =
        z.zakatDueMillimes > 0n
          ? `Haul complete — ${(Number(z.zakatDueMillimes) / 1000).toFixed(0)} DT due.`
          : 'Haul complete and no zakat due (assets below nisab).';
    } else {
      // Progress 0..100 — higher when haul is close to complete.
      zakatValue = Math.round((z.haulDaysElapsed / z.haulDays) * 100);
      zakatRationale = `Haul ${z.haulDaysElapsed}/${z.haulDays} days elapsed.`;
    }

    const components: HealthComponent[] = [
      {
        key: 'budget_discipline',
        weight: 30,
        value: budgetValue,
        rationale: budgetRationale,
      },
      {
        key: 'halal_compliance',
        weight: 30,
        value: halalValue,
        rationale: halalRationale,
      },
      {
        key: 'savings_rate',
        weight: 25,
        value: savingsValue,
        rationale: savingsRationale,
      },
      {
        key: 'zakat_readiness',
        weight: 15,
        value: zakatValue,
        rationale: zakatRationale,
      },
    ];

    const total = Math.round(
      components.reduce((s, c) => s + c.value * c.weight, 0) /
        components.reduce((s, c) => s + c.weight, 0),
    );

    const weakest = [...components].sort((a, b) => a.value - b.value)[0]!;
    const tip = tipFor(weakest.key);

    // Persist snapshot — one row per (user, month). The `asOf` timestamp is
    // refreshed on every call so the UI sees the latest computation time,
    // but we never grow the snapshot table unbounded.
    const snapshot = await this.prisma.healthScoreSnapshot.upsert({
      where: { userId_monthKey: { userId, monthKey } },
      create: {
        userId,
        monthKey,
        asOf: now,
        total,
        budgetDiscipline: budgetValue,
        halalCompliance: halalValue,
        savingsRate: savingsValue,
        zakatReadiness: zakatValue,
        tip,
        components: components as unknown as Prisma.InputJsonValue,
      },
      update: {
        asOf: now,
        total,
        budgetDiscipline: budgetValue,
        halalCompliance: halalValue,
        savingsRate: savingsValue,
        zakatReadiness: zakatValue,
        tip,
        components: components as unknown as Prisma.InputJsonValue,
      },
    });

    return {
      userId,
      asOf: snapshot.asOf.toISOString(),
      total,
      components,
      tip,
    };
  }
}

function tipFor(key: HealthComponent['key']): string {
  switch (key) {
    case 'budget_discipline':
      return 'Tighten one over-spent budget by 10% next week — small wins compound.';
    case 'halal_compliance':
      return 'Review any doubtful transactions and override or recategorize to clean up the trail.';
    case 'savings_rate':
      return 'Aim for a 10% automated transfer to your top savings goal each payday.';
    case 'zakat_readiness':
      return 'Update your gold price and asset values monthly so your haul countdown stays accurate.';
  }
}
