'use client';

import { useTranslation } from 'react-i18next';
import { RefreshCcw, ShoppingBasket } from 'lucide-react';
import type { Budget } from '@zubbi/types';
import { BudgetBar } from './budget-bar';
import { Card, CardContent } from '@/components/ui/card';
import { useLocale } from '@/components/providers/locale-provider';
import { formatDT } from '@/lib/money';

export function BudgetCard({ budget }: { budget: Budget }) {
  const { t } = useTranslation();
  const { locale, useArabicNumerals } = useLocale();
  const spent = Number(BigInt(budget.spentMillimes as unknown as bigint | number | string));
  const limit = Number(BigInt(budget.limitMillimes as unknown as bigint | number | string));
  const pct = limit > 0 ? (spent / limit) * 100 : 0;
  const warning = pct >= 80 && pct < 100;
  const overspent = pct >= 100;
  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-500">
              <ShoppingBasket className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <div className="text-sm font-semibold text-slate-900">
                  {t(`categories.${budget.category}`)}
                </div>
                {budget.rolloverEnabled ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary-soft)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-primary-deep)]">
                    <RefreshCcw className="h-2.5 w-2.5" />
                    {t('budgets.rollsOver')}
                  </span>
                ) : null}
              </div>
              <div className="text-xs text-slate-500">
                {formatDT(budget.spentMillimes, locale, { useArabicNumerals })} {t('common.of')}{' '}
                {formatDT(budget.limitMillimes, locale, { useArabicNumerals })}
              </div>
            </div>
          </div>
          <div className="text-xs font-medium text-slate-500">{Math.round(pct)}%</div>
        </div>
        <BudgetBar spent={budget.spentMillimes} limit={budget.limitMillimes} />
        <div className="flex flex-wrap items-center gap-2">
          {warning ? (
            <span className="inline-flex items-center rounded-full bg-[var(--color-doubtful-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-doubtful)]">
              {t('budgets.alert80')}
            </span>
          ) : null}
          {overspent ? (
            <span className="inline-flex items-center rounded-full bg-[var(--color-haram-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-haram)]">
              {t('budgets.overspent')}
            </span>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
