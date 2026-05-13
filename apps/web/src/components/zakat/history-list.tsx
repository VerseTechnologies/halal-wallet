'use client';

import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';
import { useLocale } from '@/components/providers/locale-provider';
import { formatDT } from '@/lib/money';
import { formatDate } from '@/lib/dates';

export function HistoryList({
  history,
}: {
  history: { id: string; amountMillimes: number; paidAt: string; recipientNote: string | null }[];
}) {
  const { t } = useTranslation();
  const { locale, useArabicNumerals } = useLocale();
  if (!history.length) {
    return (
      <Card>
        <CardContent className="px-6 py-10 text-center text-sm text-slate-500">
          No Zakat payments recorded yet.
        </CardContent>
      </Card>
    );
  }
  return (
    <Card>
      <CardContent className="divide-y divide-slate-100 p-2">
        {history.map((h) => (
          <div key={h.id} className="flex items-center justify-between px-3 py-3">
            <div>
              <div className="text-sm font-medium text-slate-900">
                {formatDate(h.paidAt, locale)}
              </div>
              {h.recipientNote ? (
                <div className="mt-0.5 text-xs text-slate-500">{h.recipientNote}</div>
              ) : null}
            </div>
            <div className="text-sm font-semibold text-[var(--color-accent)]">
              {formatDT(h.amountMillimes, locale, { useArabicNumerals })}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
