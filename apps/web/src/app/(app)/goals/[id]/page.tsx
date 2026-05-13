'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import type { SavingsGoal } from '@zubbi/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ContributionSheet } from '@/components/goals/contribution-sheet';
import { getGoal } from '@/lib/api/goals';
import { useLocale } from '@/components/providers/locale-provider';
import { formatDT } from '@/lib/money';
import { formatDate } from '@/lib/dates';

export default function GoalDetailPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { locale, useArabicNumerals } = useLocale();

  const [goal, setGoal] = React.useState<SavingsGoal | null>(null);
  const [loading, setLoading] = React.useState(true);

  const reload = React.useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      setGoal(await getGoal(id));
    } catch {
      setGoal(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  if (loading) return <Skeleton className="h-72 w-full" />;
  if (!goal) {
    return (
      <Card>
        <CardContent className="grid place-items-center px-6 py-16 text-center text-slate-500">
          {t('goals.notFound')}
        </CardContent>
      </Card>
    );
  }
  const currentMs = Number(
    BigInt(goal.currentMillimes as unknown as bigint | number | string),
  );
  const targetMs = Number(
    BigInt(goal.targetMillimes as unknown as bigint | number | string),
  );
  const pct = targetMs > 0 ? Math.min(100, (currentMs / targetMs) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => router.push('/goals')}>
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          {t('common.back')}
        </Button>
        <ContributionSheet goalId={goal.id} onAdded={reload} />
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{goal.name}</h1>
              <div className="mt-1 text-sm text-slate-500">{t(`goals.templates.${goal.template}`)}</div>
            </div>
            <div className="text-right rtl:text-left">
              <div className="text-3xl font-semibold text-slate-900">
                {formatDT(goal.currentMillimes, locale, { useArabicNumerals })}
              </div>
              <div className="text-xs text-slate-500">
                {t('goals.target')} {formatDT(goal.targetMillimes, locale, { useArabicNumerals })}
              </div>
            </div>
          </div>
          <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div className="h-full bg-[var(--color-primary)]" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
            <span>{t('goals.percentComplete', { pct: Math.round(pct) })}</span>
            {goal.targetDate ? <span>{t('goals.eta')}: {formatDate(goal.targetDate, locale)}</span> : null}
          </div>
          <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            {t('goals.monthly')}:{' '}
            <span className="font-medium text-slate-800">
              {formatDT(goal.monthlyContributionMillimes, locale, { useArabicNumerals })}
            </span>
          </div>
        </CardContent>
      </Card>

      <div className="rounded-2xl border border-[var(--color-primary-soft)] bg-[var(--color-primary-soft)]/30 px-4 py-3 text-sm text-[var(--color-primary-deep)]">
        {t('goals.notice')}
      </div>
    </div>
  );
}
