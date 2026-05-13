'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import type { HalalStatus, Transaction } from '@zubbi/types';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { overrideClassification } from '@/lib/api/transactions';
import { ApiError } from '@/lib/api/client';

interface Props {
  transaction: Transaction;
  /** Hide entirely (e.g. when user picked 'track_only' strictness). */
  hidden?: boolean;
  onUpdated?: (tx: Transaction) => void;
}

const ICONS: Record<HalalStatus, React.ReactNode> = {
  halal: <CheckCircle2 className="h-3 w-3" />,
  doubtful: <AlertTriangle className="h-3 w-3" />,
  haram: <XCircle className="h-3 w-3" />,
};

export function HalalBadge({ transaction, hidden, onUpdated }: Props) {
  const { t } = useTranslation();
  const toast = useToast();
  const [open, setOpen] = React.useState(false);
  const [working, setWorking] = React.useState<HalalStatus | null>(null);

  if (hidden) return null;

  async function setStatus(s: HalalStatus) {
    setWorking(s);
    try {
      const updated = await overrideClassification(transaction.id, s);
      onUpdated?.(updated);
      toast.add({ title: t('common.updated'), intent: 'success' });
      setOpen(false);
    } catch (err) {
      toast.add({
        title: t('common.error'),
        description: err instanceof ApiError ? err.message : undefined,
        intent: 'error',
      });
    } finally {
      setWorking(null);
    }
  }

  const variant =
    transaction.halalStatus === 'halal'
      ? 'halal'
      : transaction.halalStatus === 'haram'
        ? 'haram'
        : 'doubtful';

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-ring)]"
        >
          <Badge variant={variant} className="cursor-pointer">
            {ICONS[transaction.halalStatus]}
            <span>{t(`transactions.${transaction.halalStatus}`)}</span>
          </Badge>
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(18rem,calc(100vw-2rem))]"
      >
        <div className="space-y-3">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              {t('transactions.halalStatus')}
            </div>
            <p className="mt-1 text-sm text-slate-700">{transaction.halalReason}</p>
          </div>
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500">{t('transactions.reclassify')}</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['halal', 'doubtful', 'haram'] as HalalStatus[]).map((s) => (
                <Button
                  key={s}
                  variant={transaction.halalStatus === s ? 'default' : 'secondary'}
                  size="sm"
                  onClick={() => void setStatus(s)}
                  disabled={!!working}
                >
                  {t(`transactions.${s}`)}
                </Button>
              ))}
            </div>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
