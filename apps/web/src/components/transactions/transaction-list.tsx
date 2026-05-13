'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';
import type { Transaction } from '@zubbi/types';
import { TransactionRow } from './transaction-row';
import { useLocale } from '@/components/providers/locale-provider';
import { relativeDateBucket } from '@/lib/dates';
import { Card } from '@/components/ui/card';

export function TransactionList({
  transactions,
  hideHalal,
  onUpdated,
  emptyHint,
}: {
  transactions: Transaction[];
  hideHalal?: boolean;
  onUpdated?: (tx: Transaction) => void;
  emptyHint?: React.ReactNode;
}) {
  const { t } = useTranslation();
  const { locale } = useLocale();

  if (!transactions.length) {
    return (
      <Card className="grid place-items-center px-6 py-16 text-center">
        <div className="space-y-2 text-slate-500">
          <div className="text-sm font-medium text-slate-700">{t('transactions.empty')}</div>
          {emptyHint}
        </div>
      </Card>
    );
  }

  const groups = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const key = relativeDateBucket(tx.date, locale);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(tx);
  }

  return (
    <div className="space-y-6">
      {Array.from(groups.entries()).map(([label, items]) => (
        <div key={label}>
          <div className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
            {label}
          </div>
          <Card className="divide-y divide-slate-100 p-2">
            {items.map((tx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                hideHalal={hideHalal}
                onUpdated={onUpdated}
              />
            ))}
          </Card>
        </div>
      ))}
    </div>
  );
}
