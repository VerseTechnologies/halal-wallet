'use client';

import { useTranslation } from 'react-i18next';
import { ShoppingBasket } from 'lucide-react';
import type { Budget } from '@zubbi/types';
import { BudgetBar } from './budget-bar';
import { Card, CardContent } from '@/components/ui/card';
import { useLocale } from '@/components/providers/locale-provider';
import { formatDT } from '@/lib/money';

export function BudgetCard({ budget }: { budget: Budget }) {
  const { t } = useTranslation();
  const { locale, useArabicNumerals } = useLocale();
  const pct = budget.limitMillimes > 0 ? (budget.spentMillimes / budget.limitMillimes) * 100 : 0;
  return (
    <Card>
      <CardContent className="space-y-3 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-500">
              <ShoppingBasket className="h-4 w-4" />
            </span>
            <div>
              <div className="text-sm font-semibold text-slate-900">
                {t(`categories.${budget.category}`)}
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
        {pct >= 100 ? (
          <div className="text-xs font-medium text-[var(--color-haram-deep)]">{t('budgets.overspent')}</div>
        ) : null}
      </CardContent>
    </Card>
  );
}
