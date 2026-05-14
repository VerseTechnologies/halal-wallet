'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check } from 'lucide-react';
import type { SavingsGoal } from '@zubbi/types';
import { Card, CardContent } from '@/components/ui/card';
import { useLocale } from '@/components/providers/locale-provider';
import { formatDT } from '@/lib/money';

export function GoalCard({ goal }: { goal: SavingsGoal }) {
  const { t } = useTranslation();
  const { locale, useArabicNumerals } = useLocale();
  const current = Number(BigInt(goal.currentMillimes as unknown as bigint | number | string));
  const target = Number(BigInt(goal.targetMillimes as unknown as bigint | number | string));
  const pct = target > 0 ? Math.min(100, (current / target) * 100) : 0;
  const reached = target > 0 && current >= target;
  const r = 42;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  return (
    <Link href={`/goals/${goal.id}`}>
      <Card className="group h-full transition-shadow hover:shadow-md">
        <CardContent className="flex items-center gap-4 p-5">
          <div className="relative h-24 w-24 shrink-0">
            <svg viewBox="0 0 100 100" className="-rotate-90">
              <circle cx="50" cy="50" r={r} stroke="#e2e8f0" strokeWidth="8" fill="none" />
              <circle
                cx="50"
                cy="50"
                r={r}
                stroke={reached ? 'var(--color-halal)' : 'var(--color-primary)'}
                strokeWidth="8"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={`${dash} ${c - dash}`}
              />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-sm font-semibold text-slate-900">
              {Math.round(pct)}%
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3 className="truncate text-base font-semibold text-slate-900">{goal.name}</h3>
              {reached ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-halal-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-halal)]">
                  <Check className="h-3 w-3" />
                  {t('goals.reached')}
                </span>
              ) : null}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">{t(`goals.templates.${goal.template}`)}</div>
            <div className="mt-3 text-sm text-slate-700">
              {formatDT(goal.currentMillimes, locale, { useArabicNumerals })}{' '}
              <span className="text-slate-400">/ </span>
              <span className="font-medium">
                {formatDT(goal.targetMillimes, locale, { useArabicNumerals })}
              </span>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
        </CardContent>
      </Card>
    </Link>
  );
}
