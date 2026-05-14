'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Check, Trash2 } from 'lucide-react';
import type { GoalContribution, SavingsGoal } from '@zubbi/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { ContributionSheet } from '@/components/goals/contribution-sheet';
import { deleteContribution, getGoal, listContributions } from '@/lib/api/goals';
import { ApiError } from '@/lib/api/client';
import { useLocale } from '@/components/providers/locale-provider';
import { formatDT } from '@/lib/money';
import { formatDate } from '@/lib/dates';

export default function GoalDetailPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { locale, useArabicNumerals } = useLocale();

  const [goal, setGoal] = React.useState<SavingsGoal | null>(null);
  const [contributions, setContributions] = React.useState<GoalContribution[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [contributionsLoading, setContributionsLoading] = React.useState(true);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const reloadGoal = React.useCallback(async () => {
    if (!id) return;
    try {
      setGoal(await getGoal(id));
    } catch {
      setGoal(null);
    }
  }, [id]);

  const reloadContributions = React.useCallback(async () => {
    if (!id) return;
    setContributionsLoading(true);
    try {
      setContributions(await listContributions(id));
    } catch {
      setContributions([]);
    } finally {
      setContributionsLoading(false);
    }
  }, [id]);

  const reload = React.useCallback(async () => {
    setLoading(true);
    await Promise.all([reloadGoal(), reloadContributions()]);
    setLoading(false);
  }, [reloadGoal, reloadContributions]);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  async function onDeleteContribution(contributionId: string) {
    if (!id) return;
    if (!window.confirm(t('goals.deleteContributionConfirm'))) return;
    setDeletingId(contributionId);
    try {
      await deleteContribution(id, contributionId);
      toast.add({ title: t('common.deleted'), intent: 'success' });
      await Promise.all([reloadGoal(), reloadContributions()]);
    } catch (err) {
      toast.add({
        title: t('common.error'),
        description: err instanceof ApiError ? err.message : undefined,
        intent: 'error',
      });
    } finally {
      setDeletingId(null);
    }
  }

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
  const reached = targetMs > 0 && currentMs >= targetMs;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button variant="ghost" onClick={() => router.push('/goals')}>
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          {t('common.back')}
        </Button>
        {reached ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-halal-soft)] px-3 py-1 text-xs font-medium text-[var(--color-halal)]">
            <Check className="h-3.5 w-3.5" />
            {t('goals.reached')}
          </span>
        ) : (
          <ContributionSheet goalId={goal.id} onAdded={() => void reload()} />
        )}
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
            <div
              className={
                reached
                  ? 'h-full bg-[var(--color-halal)]'
                  : 'h-full bg-[var(--color-primary)]'
              }
              style={{ width: `${pct}%` }}
            />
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

      {/* Contributions list */}
      <Card>
        <CardContent className="p-6">
          <h2 className="text-sm font-semibold text-slate-900">
            {t('goals.contributions')}
          </h2>
          {contributionsLoading ? (
            <div className="mt-4 space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : contributions.length === 0 ? (
            <div className="mt-4 text-sm text-slate-500">
              {t('goals.contributionsEmpty')}
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-slate-100">
              {contributions.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">
                      {formatDT(c.amountMillimes, locale, { useArabicNumerals })}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{t(`goals.contributionSource.${c.source}`)}</span>
                      <span aria-hidden>·</span>
                      <span>{formatDate(c.date, locale)}</span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void onDeleteContribution(c.id)}
                    disabled={deletingId === c.id}
                    aria-label={t('common.delete')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="rounded-2xl border border-[var(--color-primary-soft)] bg-[var(--color-primary-soft)]/30 px-4 py-3 text-sm text-[var(--color-primary-deep)]">
        {t('goals.notice')}
      </div>
    </div>
  );
}
