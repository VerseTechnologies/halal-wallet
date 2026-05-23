'use client';

import * as React from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowDownRight, ArrowUpRight, Plus, Receipt, Lightbulb } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { HealthRing } from '@/components/health/health-ring';
import { ComponentChip } from '@/components/health/component-chip';
import { PieByHalal, type HalalSlice } from '@/components/charts/pie-by-halal';
import { BarByCategory } from '@/components/charts/bar-by-category';
import { useAuth } from '@/components/providers/auth-provider';
import { useLocale } from '@/components/providers/locale-provider';
import { getHealthScore } from '@/lib/api/health';
import { listTransactions } from '@/lib/api/transactions';
import type { HealthScore, Transaction, HalalStatus, Category } from '@zubbi/types';
import { formatDT } from '@/lib/money';

export default function DashboardPage() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const { locale, useArabicNumerals } = useLocale();
  const [score, setScore] = React.useState<HealthScore | null>(null);
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, tx] = await Promise.all([
          getHealthScore().catch(() => null),
          listTransactions({ limit: 100 }).catch(() => ({ items: [], nextCursor: null })),
        ]);
        if (cancelled) return;
        setScore(s);
        setTransactions(tx.items);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const firstName = (profile?.fullName ?? '').split(' ')[0] ?? '';

  const summary = React.useMemo(() => {
    const now = new Date();
    const m = now.getMonth();
    const y = now.getFullYear();
    let income = 0;
    let spend = 0;
    const halal: Record<HalalStatus, number> = { halal: 0, doubtful: 0, haram: 0 };
    const byCategory: Record<string, number> = {};
    for (const tx of transactions) {
      const d = new Date(tx.date);
      if (d.getMonth() !== m || d.getFullYear() !== y) continue;
      // Defend against API still serializing BigInt as string.
      const amt = Math.abs(
        Number(BigInt(tx.amountMillimes as unknown as bigint | number | string)),
      );
      if (tx.type === 'income') income += amt;
      else {
        spend += amt;
        halal[tx.halalStatus] += amt;
        byCategory[tx.category] = (byCategory[tx.category] ?? 0) + amt;
      }
    }
    const topCategories: { category: Category | string; amount: number }[] = Object.entries(
      byCategory,
    )
      .map(([category, amount]) => ({ category, amount: amount / 1000 })) // DT
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
    return { income, spend, net: income - spend, halal, topCategories };
  }, [transactions]);

  const fmt = (m: number) => formatDT(m, locale, { useArabicNumerals });

  return (
    <div className="space-y-6">
      {/* greeting */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 md:text-3xl">
            {t('dashboard.greeting', { name: firstName || '👋' })}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t('dashboard.healthHelp')}</p>
        </div>
        <div className="hidden flex-wrap items-center gap-2 md:flex">
          <Link href="/transactions/new">
            <Button>
              <Plus className="h-4 w-4" />
              {t('dashboard.addTx')}
            </Button>
          </Link>
          <Link href="/transactions/new?tab=ocr">
            <Button variant="secondary">
              <Receipt className="h-4 w-4" />
              {t('dashboard.scanReceipt')}
            </Button>
          </Link>
        </div>
      </div>

      {/* Score — ring centers and shrinks on mobile (~140-160px). */}
      <Card className="overflow-hidden">
        <CardContent className="grid items-center gap-6 p-4 md:grid-cols-[260px_1fr] md:gap-8 md:p-8">
          <div className="flex justify-center md:justify-start">
            <div className="aspect-square w-[150px] md:w-[200px]">
              <HealthRing value={score?.total ?? 0} label={t('dashboard.healthScore')} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {(score?.components ?? defaultComponents()).map((c, i) => (
              <ComponentChip
                key={c.key}
                label={t(`dashboard.components.${c.key}` as const)}
                value={c.value}
                weight={c.weight}
                tone={i === 1 ? 'accent' : 'primary'}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Quick stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={t('dashboard.income')} value={fmt(summary.income)} tone="up" />
        <StatCard label={t('dashboard.spend')} value={fmt(summary.spend)} tone="down" />
        <StatCard label={t('dashboard.net')} value={fmt(summary.net)} tone={summary.net >= 0 ? 'up' : 'down'} />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.halalSplit')}</CardTitle>
          </CardHeader>
          <CardContent>
            <PieByHalal
              data={(
                [
                  { status: 'halal', value: summary.halal.halal, label: t('transactions.halal') },
                  { status: 'doubtful', value: summary.halal.doubtful, label: t('transactions.doubtful') },
                  { status: 'haram', value: summary.halal.haram, label: t('transactions.haram') },
                ] satisfies HalalSlice[]
              ).filter((d) => d.value > 0)}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('dashboard.byCategory')}</CardTitle>
          </CardHeader>
          <CardContent>
            <BarByCategory
              data={summary.topCategories.map((c) => ({ category: c.category, amount: c.amount }))}
              formatter={(c) => t(`categories.${c}` as const)}
            />
          </CardContent>
        </Card>
      </div>

      {/* Tip */}
      <Card className="border-[var(--color-accent-soft)] bg-[var(--color-accent-soft)]/40">
        <CardContent className="flex items-start gap-3 p-5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent)]">
            <Lightbulb className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">{t('dashboard.tip')}</div>
            <p className="mt-1 text-sm text-slate-700">
              {score?.tip ??
                (loading ? t('common.loading') : t('dashboard.zakatTipFallback'))}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function defaultComponents(): HealthScore['components'] {
  return [
    { key: 'budget_discipline', weight: 0.3, value: 0, rationale: '' },
    { key: 'halal_compliance', weight: 0.3, value: 0, rationale: '' },
    { key: 'savings_rate', weight: 0.25, value: 0, rationale: '' },
    { key: 'zakat_readiness', weight: 0.15, value: 0, rationale: '' },
  ];
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'up' | 'down';
}) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="font-medium uppercase tracking-wide">{label}</span>
          {tone === 'up' ? (
            <ArrowUpRight className="h-4 w-4 text-[var(--color-halal-deep)]" />
          ) : (
            <ArrowDownRight className="h-4 w-4 text-[var(--color-haram-deep)]" />
          )}
        </div>
        <div className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</div>
      </CardContent>
    </Card>
  );
}
