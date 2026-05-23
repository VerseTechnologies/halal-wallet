'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Bus,
  Car,
  CreditCard,
  Gift,
  GraduationCap,
  HandCoins,
  Heart,
  Home,
  PiggyBank,
  Plane,
  Receipt,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Utensils,
  Zap,
} from 'lucide-react';
import type { Category, Transaction } from '@zubbi/types';
import { HalalBadge } from './halal-badge';
import { useLocale } from '@/components/providers/locale-provider';
import { formatDT } from '@/lib/money';

const CATEGORY_ICON: Record<Category, React.ComponentType<{ className?: string }>> = {
  groceries: ShoppingBasket,
  restaurants: Utensils,
  transport: Bus,
  fuel: Car,
  utilities: Zap,
  rent: Home,
  healthcare: Heart,
  education: GraduationCap,
  family: HandCoins,
  charity: Sparkles,
  entertainment: Sparkles,
  subscriptions: Receipt,
  shopping: ShoppingBag,
  travel: Plane,
  fees: CreditCard,
  salary: PiggyBank,
  gift: Gift,
  other: Receipt,
};

export function TransactionRow({
  transaction,
  hideHalal,
  onUpdated,
}: {
  transaction: Transaction;
  hideHalal?: boolean;
  onUpdated?: (tx: Transaction) => void;
}) {
  const { t } = useTranslation();
  const { locale, useArabicNumerals } = useLocale();
  const Icon = CATEGORY_ICON[transaction.category] ?? Receipt;
  const sign = transaction.type === 'income' ? '+' : '−';
  const colour =
    transaction.type === 'income' ? 'text-[var(--color-halal-deep)]' : 'text-slate-900';

  return (
    <div className="group flex items-center justify-between gap-2 rounded-2xl px-3 py-3 transition-colors active:bg-slate-100 sm:gap-3 hover:bg-slate-50">
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-500 group-hover:bg-white">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-slate-900">{transaction.merchant}</div>
          <div className="truncate text-xs text-slate-500">
            {t(`categories.${transaction.category}`)}
            {transaction.description ? ` · ${transaction.description}` : ''}
          </div>
        </div>
      </div>
      <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
        <div className={`text-sm font-semibold tabular-nums ${colour}`}>
          {sign}
          {formatDT(Math.abs(transaction.amountMillimes), locale, { useArabicNumerals })}
        </div>
        <HalalBadge transaction={transaction} hidden={hideHalal} onUpdated={onUpdated} />
      </div>
    </div>
  );
}
