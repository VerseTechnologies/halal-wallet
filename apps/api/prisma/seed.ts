/**
 * Demo seed for Halal Wallet.
 *
 * Creates:
 *   - user demo@halalwallet.tn with phone +21620000000 (password Demo@2026)
 *   - profile: en locale, balanced strictness, onboardingComplete=true
 *   - 2 accounts (BIAT current + Zitouna savings)
 *   - 90 days of transactions on BIAT including planted haram & doubtful samples
 *   - 5 budgets for the current month
 *   - 3 savings goals
 *   - Zakat state w/ nisabReachedAt = ~11 lunar months ago
 *   - Initial health score snapshot
 *
 * Re-runnable: deletes the demo user first if it already exists.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

// Load the monorepo-root .env BEFORE importing Prisma client.
loadDotenv();

import { PrismaClient, Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { HalalClassifier, OvhAiClient } from '@zubbi/ai';

function loadDotenv(): void {
  for (const candidate of [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
    path.resolve(__dirname, '../../../.env'),
  ]) {
    if (fs.existsSync(candidate)) {
      const content = fs.readFileSync(candidate, 'utf8');
      for (const line of content.split('\n')) {
        const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line);
        if (!m) continue;
        const [, key, rawValue] = m;
        if (process.env[key!] === undefined) {
          let value = rawValue!.trim();
          if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
          ) {
            value = value.slice(1, -1);
          }
          process.env[key!] = value;
        }
      }
      return;
    }
  }
}

const DEMO_EMAIL = 'demo@halalwallet.tn';
const DEMO_PHONE = '+21620000000';
const DEMO_PASSWORD = 'Demo@2026';

const LUNAR_DAY_MS = 24 * 3600 * 1000;
const LUNAR_MONTH_DAYS = 354 / 12; // 29.5

type TxSeed = {
  daysAgo: number;
  merchant: string;
  description?: string;
  amountDt: number;
  type: 'spend' | 'income';
  category: string;
};

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const ovhKey = process.env.OVH_AI_API_KEY;
  const ovhUrl = process.env.OVH_AI_ENDPOINT_URL;
  const classifier: HalalClassifier = (() => {
    if (ovhKey && ovhUrl) {
      try {
        const client = new OvhAiClient({
          baseUrl: ovhUrl,
          apiKey: ovhKey,
          textModel: process.env.OVH_AI_TEXT_MODEL ?? 'Mixtral-8x22B-Instruct-v0.1',
          embeddingModel:
            process.env.OVH_AI_EMBEDDING_MODEL ?? 'bge-multilingual-gemma2',
          visionModel: process.env.OVH_AI_VISION_MODEL ?? 'Qwen2.5-VL-72B-Instruct',
        });
        return new HalalClassifier({ ovh: client, llmFallback: false });
      } catch (err) {
        // Fall through to a stub classifier (rules-only).
      }
    }
    // Stub OVH client that throws on any call — classifier is configured with
    // llmFallback=false so rules-only path is used.
    const stubClient = {} as unknown as OvhAiClient;
    return new HalalClassifier({ ovh: stubClient, llmFallback: false });
  })();

  await deleteDemoUserIfExists();

  console.log('Seeding demo user…');
  const passwordHash = await argon2.hash(DEMO_PASSWORD, { type: argon2.argon2id });
  const user = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      phone: DEMO_PHONE,
      passwordHash,
      emailVerified: true,
      phoneVerified: true,
      profile: {
        create: {
          fullName: 'Halal Wallet Demo',
          locale: 'en',
          classificationStrictness: 'balanced',
          monthlyIncomeRange: '2000_4000',
          employmentType: 'salaried',
          ageRange: '25_32',
          goals: ['Apartment down payment', 'Hajj', 'Emergency fund'],
          // Round-up is opt-in — the demo profile keeps it off so the seed
          // doesn't auto-create goal contributions.
          roundUpEnabled: false,
          onboardingComplete: true,
        },
      },
      zakatState: {
        create: {
          // Nisab reached 11 lunar months ago → demo shows ~1 month to go.
          nisabReachedAt: new Date(Date.now() - 11 * LUNAR_MONTH_DAYS * LUNAR_DAY_MS),
          goldPriceMillimesPerGram: BigInt(240_000),
          silverPriceMillimesPerGram: BigInt(3_500),
        },
      },
    },
    select: { id: true },
  });

  console.log('Creating accounts…');
  const biat = await prisma.account.create({
    data: {
      userId: user.id,
      name: 'BIAT current',
      source: 'manual',
      bankName: 'BIAT',
      currency: 'TND',
      openingBalanceMillimes: BigInt(2_840_000),
      currentBalanceMillimes: BigInt(2_840_000),
    },
  });
  const zitouna = await prisma.account.create({
    data: {
      userId: user.id,
      name: 'Zitouna savings',
      source: 'manual',
      bankName: 'Banque Zitouna',
      currency: 'TND',
      openingBalanceMillimes: BigInt(5_200_000),
      currentBalanceMillimes: BigInt(5_200_000),
    },
  });

  console.log('Generating 90 days of transactions…');
  const seedTxs = buildTransactionSeed();
  for (const tx of seedTxs) {
    const date = new Date(Date.now() - tx.daysAgo * 24 * 3600 * 1000);
    const c = await classifier
      .classify({
        merchant: tx.merchant,
        description: tx.description ?? '',
        category: tx.category as never,
        amountMillimes: tx.amountDt * 1000,
        locale: 'en',
        strictness: 'balanced',
      })
      .catch(() => ({
        status: 'doubtful' as const,
        reason: 'Classifier unavailable',
        ruleId: 'fallback_default',
        confidence: 0.3,
      }));

    await prisma.transaction.create({
      data: {
        userId: user.id,
        accountId: biat.id,
        date,
        merchant: tx.merchant,
        description: tx.description ?? '',
        amountMillimes: BigInt(tx.amountDt * 1000),
        type: tx.type,
        category: tx.category,
        halalStatus: c.status,
        halalReason: c.reason,
        halalRuleId: c.ruleId,
        source: 'seed',
      },
    });
  }

  // Recompute the running BIAT balance from seeded txs.
  await recomputeAccountBalance(biat.id);

  console.log('Creating budgets…');
  const monthKey = currentMonthKey();
  const budgets: Array<{ category: string; limitDt: number }> = [
    { category: 'groceries', limitDt: 400 },
    { category: 'transport', limitDt: 200 },
    { category: 'restaurants', limitDt: 250 },
    { category: 'utilities', limitDt: 180 },
    { category: 'entertainment', limitDt: 100 },
  ];
  for (const b of budgets) {
    await prisma.budget.create({
      data: {
        userId: user.id,
        category: b.category,
        month: monthKey,
        limitMillimes: BigInt(b.limitDt * 1000),
      },
    });
  }

  console.log('Creating savings goals…');
  await prisma.savingsGoal.createMany({
    data: [
      {
        userId: user.id,
        name: 'Apartment down payment',
        template: 'apartment',
        targetMillimes: BigInt(25_000_000),
        currentMillimes: BigInt(5_200_000),
        monthlyContributionMillimes: BigInt(400_000),
      },
      {
        userId: user.id,
        name: 'Hajj',
        template: 'hajj_umrah',
        targetMillimes: BigInt(12_000_000),
        currentMillimes: BigInt(800_000),
        monthlyContributionMillimes: BigInt(200_000),
      },
      {
        userId: user.id,
        name: 'Emergency fund',
        template: 'emergency',
        targetMillimes: BigInt(6_000_000),
        currentMillimes: BigInt(2_100_000),
        monthlyContributionMillimes: BigInt(150_000),
      },
    ],
  });

  console.log('Seeding zakat assets…');
  // Demo total = cash 19,000 DT + 12g gold × 240 DT/g (= 2,880 DT) = 21,880 DT,
  // which sits just above the 20,400 DT nisab (85g × 240 DT). The Zakat state
  // service will keep nisabReachedAt populated and the haul will continue to
  // count down as designed.
  await prisma.zakatAsset.createMany({
    data: [
      {
        userId: user.id,
        type: 'cash',
        valueMillimes: BigInt(19_000_000),
        note: 'BIAT + Zitouna combined',
      },
      {
        userId: user.id,
        type: 'gold_grams',
        units: 12,
        valueMillimes: BigInt(0),
        note: 'Family heirloom — 12g of 22k',
      },
    ],
  });

  console.log('Computing initial health snapshot…');
  await persistInitialHealthSnapshot(user.id);

  // Final counts
  const counts = await collectCounts(user.id);
  console.log('Seed complete:');
  for (const [k, v] of Object.entries(counts)) {
    console.log(`  ${k}: ${v}`);
  }
  console.log(`\nDemo login:`);
  console.log(`  email:    ${DEMO_EMAIL}`);
  console.log(`  phone:    ${DEMO_PHONE}`);
  console.log(`  password: ${DEMO_PASSWORD}`);
  void zitouna;
}

async function deleteDemoUserIfExists(): Promise<void> {
  const existing = await prisma.user.findUnique({
    where: { email: DEMO_EMAIL },
    select: { id: true },
  });
  if (!existing) return;
  console.log(`Removing existing demo user ${existing.id}…`);
  // Cascading deletes will take care of dependent rows.
  await prisma.user.delete({ where: { id: existing.id } });
}

async function recomputeAccountBalance(accountId: string): Promise<void> {
  const account = await prisma.account.findUnique({ where: { id: accountId } });
  if (!account) return;
  const txs = await prisma.transaction.findMany({
    where: { accountId },
    select: { type: true, amountMillimes: true },
  });
  let bal = account.openingBalanceMillimes;
  for (const t of txs) {
    if (t.type === 'income') bal += t.amountMillimes;
    else bal -= t.amountMillimes;
  }
  await prisma.account.update({
    where: { id: accountId },
    data: { currentBalanceMillimes: bal },
  });
}

function currentMonthKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

async function collectCounts(userId: string) {
  const [users, accounts, txs, budgets, goals, zakatAssets, snaps] = await Promise.all([
    prisma.user.count(),
    prisma.account.count({ where: { userId } }),
    prisma.transaction.count({ where: { userId } }),
    prisma.budget.count({ where: { userId } }),
    prisma.savingsGoal.count({ where: { userId } }),
    prisma.zakatAsset.count({ where: { userId } }),
    prisma.healthScoreSnapshot.count({ where: { userId } }),
  ]);
  const byStatus = await prisma.transaction.groupBy({
    by: ['halalStatus'],
    where: { userId },
    _count: { _all: true },
  });
  const halalCounts = Object.fromEntries(
    byStatus.map((r) => [r.halalStatus, r._count._all]),
  );
  return {
    users,
    accounts,
    transactions: txs,
    budgets,
    savingsGoals: goals,
    zakatAssets,
    healthSnapshots: snaps,
    halal: halalCounts.halal ?? 0,
    haram: halalCounts.haram ?? 0,
    doubtful: halalCounts.doubtful ?? 0,
  };
}

// ─── transaction generator ────────────────────────────────────────────────

function buildTransactionSeed(): TxSeed[] {
  const out: TxSeed[] = [];

  // 1. Monthly salary on the 28th of each of the last 3 months → daysAgo
  // Approximate via 30-day calendar offsets.
  for (const monthsAgo of [0, 1, 2]) {
    out.push({
      daysAgo: monthsAgo * 30 + 2,
      merchant: 'Employer payroll',
      description: 'Salaire mensuel',
      amountDt: 2200,
      type: 'income',
      category: 'salary',
    });
  }

  // 2. Weekly groceries (12 weeks * 1.5 visits ≈ 18 entries)
  const groceryMerchants = ['Carrefour Market', 'Monoprix', 'Magasin Général', 'Aziza'];
  for (let i = 0; i < 18; i++) {
    out.push({
      daysAgo: 3 + i * 5,
      merchant: groceryMerchants[i % groceryMerchants.length]!,
      description: 'Courses hebdomadaires',
      amountDt: pickAmount(80, 140),
      type: 'spend',
      category: 'groceries',
    });
  }

  // 3. 3-4 restaurants per week → 12 weeks * 3.5 ≈ 42 entries
  const restaurantsHalal = [
    'Le Petit Tunis',
    'Dar El Jeld',
    'Le Pont',
    'Slim Resto',
    'Chez Slah',
    'Restaurant Lemdina',
  ];
  for (let i = 0; i < 42; i++) {
    out.push({
      daysAgo: 1 + Math.floor((i / 42) * 90),
      merchant: restaurantsHalal[i % restaurantsHalal.length]!,
      description: 'Déjeuner',
      amountDt: pickAmount(18, 65),
      type: 'spend',
      category: 'restaurants',
    });
  }

  // 4. Weekly fuel
  for (let week = 0; week < 12; week++) {
    out.push({
      daysAgo: 4 + week * 7,
      merchant: week % 2 === 0 ? 'Total station' : 'Shell station',
      description: 'Plein d\'essence',
      amountDt: pickAmount(60, 100),
      type: 'spend',
      category: 'fuel',
    });
  }

  // 5. Monthly STEG + SONEDE for the last 3 months
  for (let m = 0; m < 3; m++) {
    out.push({
      daysAgo: m * 30 + 10,
      merchant: 'STEG',
      description: 'Facture électricité',
      amountDt: pickAmount(85, 120),
      type: 'spend',
      category: 'utilities',
    });
    out.push({
      daysAgo: m * 30 + 14,
      merchant: 'SONEDE',
      description: 'Facture eau',
      amountDt: pickAmount(20, 45),
      type: 'spend',
      category: 'utilities',
    });
  }

  // 6. Topnet + Netflix subscriptions
  for (let m = 0; m < 3; m++) {
    out.push({
      daysAgo: m * 30 + 5,
      merchant: 'Topnet',
      description: 'Abonnement internet',
      amountDt: 59,
      type: 'spend',
      category: 'subscriptions',
    });
    out.push({
      daysAgo: m * 30 + 8,
      merchant: 'Netflix',
      description: 'Abonnement streaming',
      amountDt: 36,
      type: 'spend',
      category: 'subscriptions',
    });
  }

  // 7. Planted haram
  out.push({
    daysAgo: 18,
    merchant: 'Frais d\'agios BIAT',
    description: 'Frais d\'agios — découvert',
    amountDt: 4,
    type: 'spend',
    category: 'fees',
  });
  out.push({
    daysAgo: 48,
    merchant: 'Frais d\'agios BIAT',
    description: 'Frais d\'agios — découvert',
    amountDt: 4,
    type: 'spend',
    category: 'fees',
  });
  out.push({
    daysAgo: 31,
    merchant: 'Le Bar du Lac',
    description: 'Soirée — facture bar',
    amountDt: 35,
    type: 'spend',
    category: 'entertainment',
  });

  // 8. Doubtful samples
  const obscureShops = [
    'Boutique Souk Sidi El Béchir',
    'Khaled gadgets',
    'Maison Riadh',
    'Bazar Chedly',
  ];
  for (let i = 0; i < 6; i++) {
    out.push({
      daysAgo: 5 + i * 12,
      merchant: obscureShops[i % obscureShops.length]!,
      description: 'Achat divers',
      amountDt: pickAmount(15, 80),
      type: 'spend',
      category: 'shopping',
    });
  }

  // 9. Cash withdrawals (occasional)
  for (let i = 0; i < 4; i++) {
    out.push({
      daysAgo: 7 + i * 20,
      merchant: 'GAB BIAT',
      description: 'Retrait DAB',
      amountDt: pickAmount(40, 200),
      type: 'spend',
      category: 'other',
    });
  }

  return out;
}

function pickAmount(min: number, max: number): number {
  // Deterministic-ish "random" so seeds aren't noisy.
  const seed = (min * 2654435761 + max) >>> 0;
  const v = ((seed % 1009) / 1009) * (max - min) + min;
  return Math.round(v);
}

async function persistInitialHealthSnapshot(userId: string): Promise<void> {
  // Inline a minimal computation so the seed doesn't need to import the Nest
  // module graph. Mirrors HealthScoreService.compute.
  const now = new Date();
  const monthKey = currentMonthKey();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

  const budgets = await prisma.budget.findMany({ where: { userId, month: monthKey } });
  const spendByCat = await prisma.transaction.groupBy({
    by: ['category'],
    where: {
      userId,
      type: 'spend',
      date: { gte: monthStart, lt: monthEnd },
    },
    _sum: { amountMillimes: true },
  });
  const spendMap = new Map(spendByCat.map((r) => [r.category, Number(r._sum.amountMillimes ?? 0n)]));
  let budgetSum = 0;
  for (const b of budgets) {
    const spent = spendMap.get(b.category) ?? 0;
    const limit = Number(b.limitMillimes);
    if (limit === 0) continue;
    budgetSum += Math.max(0, Math.min(100, Math.round((1 - spent / limit) * 100)));
  }
  const budgetValue = budgets.length > 0 ? Math.round(budgetSum / budgets.length) : 100;

  const statusBreakdown = await prisma.transaction.groupBy({
    by: ['halalStatus'],
    where: { userId, type: 'spend', date: { gte: monthStart, lt: monthEnd } },
    _sum: { amountMillimes: true },
  });
  let spentHalal = 0;
  let spentHaram = 0;
  let spentDoubtful = 0;
  for (const r of statusBreakdown) {
    const v = Number(r._sum.amountMillimes ?? 0n);
    if (r.halalStatus === 'halal') spentHalal = v;
    else if (r.halalStatus === 'haram') spentHaram = v;
    else if (r.halalStatus === 'doubtful') spentDoubtful = v;
  }
  const totalSpend = spentHalal + spentHaram + spentDoubtful;
  let halalValue = 100;
  if (totalSpend > 0) {
    halalValue = Math.max(
      0,
      Math.min(
        100,
        Math.round(
          (spentHalal / totalSpend) * 100 +
            (spentDoubtful / totalSpend) * 50 -
            (spentHaram / totalSpend) * 50,
        ),
      ),
    );
  }

  const incomeAgg = await prisma.transaction.aggregate({
    where: { userId, type: 'income', date: { gte: monthStart, lt: monthEnd } },
    _sum: { amountMillimes: true },
  });
  const spendAgg = await prisma.transaction.aggregate({
    where: { userId, type: 'spend', date: { gte: monthStart, lt: monthEnd } },
    _sum: { amountMillimes: true },
  });
  const income = Number(incomeAgg._sum.amountMillimes ?? 0n);
  const spend = Number(spendAgg._sum.amountMillimes ?? 0n);
  let savingsValue = 0;
  if (income > 0) {
    const rate = (income - spend) / income;
    savingsValue = Math.max(0, Math.min(100, Math.round((rate / 0.3) * 100)));
  }

  const zakatValue = 80; // Demo: nisab reached, haul almost complete.
  const total = Math.round(
    (budgetValue * 30 + halalValue * 30 + savingsValue * 25 + zakatValue * 15) / 100,
  );
  await prisma.healthScoreSnapshot.upsert({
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
      tip: 'Watch overspending in entertainment; small wins compound.',
      components: [
        { key: 'budget_discipline', weight: 30, value: budgetValue, rationale: 'Seed baseline' },
        { key: 'halal_compliance', weight: 30, value: halalValue, rationale: 'Seed baseline' },
        { key: 'savings_rate', weight: 25, value: savingsValue, rationale: 'Seed baseline' },
        { key: 'zakat_readiness', weight: 15, value: zakatValue, rationale: 'Haul ~11 lunar months in.' },
      ] as unknown as Prisma.InputJsonValue,
    },
    update: {
      asOf: now,
      total,
      budgetDiscipline: budgetValue,
      halalCompliance: halalValue,
      savingsRate: savingsValue,
      zakatReadiness: zakatValue,
      tip: 'Watch overspending in entertainment; small wins compound.',
      components: [
        { key: 'budget_discipline', weight: 30, value: budgetValue, rationale: 'Seed baseline' },
        { key: 'halal_compliance', weight: 30, value: halalValue, rationale: 'Seed baseline' },
        { key: 'savings_rate', weight: 25, value: savingsValue, rationale: 'Seed baseline' },
        { key: 'zakat_readiness', weight: 15, value: zakatValue, rationale: 'Haul ~11 lunar months in.' },
      ] as unknown as Prisma.InputJsonValue,
    },
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
