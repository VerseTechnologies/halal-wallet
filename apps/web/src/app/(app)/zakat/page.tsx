'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, HeartHandshake, Moon } from 'lucide-react';
import type { ZakatAsset, ZakatState } from '@zubbi/types';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { useLocale } from '@/components/providers/locale-provider';
import { getZakatState, listAssets, listZakatHistory, payZakat } from '@/lib/api/zakat';
import { formatDT, dtToMillimes, millimesToDt } from '@/lib/money';
import { formatDate, hijriDate } from '@/lib/dates';
import { NisabRing } from '@/components/zakat/nisab-ring';
import { AssetEditor } from '@/components/zakat/asset-editor';
import { HistoryList } from '@/components/zakat/history-list';
import { ApiError } from '@/lib/api/client';

export default function ZakatPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { locale, useArabicNumerals } = useLocale();

  const [state, setState] = React.useState<ZakatState | null>(null);
  const [assets, setAssets] = React.useState<ZakatAsset[]>([]);
  const [history, setHistory] = React.useState<
    { id: string; amountMillimes: number; paidAt: string; recipientNote: string | null }[]
  >([]);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [amount, setAmount] = React.useState('');
  const [note, setNote] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  const reload = React.useCallback(async () => {
    setLoading(true);
    try {
      const [s, a, h] = await Promise.all([
        getZakatState().catch(() => null),
        listAssets().catch(() => []),
        listZakatHistory().catch(() => []),
      ]);
      setState(s);
      setAssets(a);
      setHistory(h);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void reload();
  }, [reload]);

  const aboveNisab =
    BigInt(state?.netZakatableMillimes ?? 0) >= BigInt(state?.nisabMillimes ?? 0);

  React.useEffect(() => {
    if (state?.zakatDueMillimes) setAmount(String(millimesToDt(state.zakatDueMillimes)));
  }, [state?.zakatDueMillimes]);

  async function onPay() {
    setSaving(true);
    try {
      await payZakat({
        amountMillimes: dtToMillimes(amount),
        recipientNote: note || null,
      });
      toast.add({ title: t('common.recorded'), intent: 'success' });
      setOpen(false);
      setNote('');
      await reload();
    } catch (err) {
      toast.add({
        title: t('common.error'),
        description: err instanceof ApiError ? err.message : undefined,
        intent: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-48" />
        <Skeleton className="h-32" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
          {t('zakat.title')}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{t('zakat.sacred')}</p>
      </div>

      {/* Hero card — gold accent.
       * Mobile: ring on TOP of amount (flex-col-reverse with text below).
       * Desktop: side-by-side grid. */}
      <Card className="relative overflow-hidden border-[var(--color-accent-soft)]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#fffbeb] via-white to-[#fef3c7]/70"
        />
        <CardContent className="relative flex flex-col-reverse items-center gap-4 p-4 md:grid md:grid-cols-[1fr_auto] md:items-center md:gap-6 md:p-8">
          <div className="w-full space-y-2 md:w-auto">
            <div className="text-xs font-medium uppercase tracking-wider text-[var(--color-accent)]">
              {t('zakat.amount')}
            </div>
            <div className="text-3xl font-semibold tracking-tight text-[var(--color-accent)] md:text-6xl">
              {formatDT(state?.zakatDueMillimes ?? 0, locale, { useArabicNumerals })}
            </div>
            <div className="text-sm text-slate-600">
              {t('zakat.netWealth')}:{' '}
              <span className="font-medium text-slate-800">
                {formatDT(state?.netZakatableMillimes ?? 0, locale, { useArabicNumerals })}
              </span>{' '}
              · {t('zakat.nisabToday')}:{' '}
              <span className="font-medium text-slate-800">
                {formatDT(state?.nisabMillimes ?? 0, locale, { useArabicNumerals })}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-2 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
                <Moon className="h-3.5 w-3.5" />
                {hijriDate(new Date(), locale)}
              </span>
              <span className="text-slate-500">{formatDate(new Date(), locale)}</span>
            </div>
            <div className="pt-1 text-sm">
              {aboveNisab ? (
                <span className="font-medium text-[var(--color-primary-deep)]">
                  {t('zakat.aboveNisab')}
                </span>
              ) : (
                <span className="font-medium text-slate-500">{t('zakat.belowNisab')}</span>
              )}
            </div>
            <div className="flex flex-col items-stretch gap-2 pt-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Button variant="accent" onClick={() => setOpen(true)} className="w-full sm:w-auto">
                <CheckCircle2 className="h-4 w-4" />
                {t('zakat.markPaid')}
              </Button>
              <a
                href="https://croissantrouge.tn"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 text-sm font-medium text-[var(--color-primary-deep)] hover:underline"
              >
                <HeartHandshake className="h-4 w-4" />
                {t('zakat.donateCroissantRouge')}
              </a>
            </div>
          </div>
          {/* Ring — 160 on mobile, 220 on md+ */}
          <div className="aspect-square w-[160px] md:w-[220px]">
            <NisabRing
              haulDays={state?.haulDays ?? 354}
              elapsed={state?.haulDaysElapsed ?? 0}
            />
          </div>
        </CardContent>
      </Card>

      {state?.haulComplete ? (
        <Card className="border-[var(--color-haram-soft)] bg-[var(--color-haram-soft)]/60">
          <CardContent className="p-5 text-sm font-medium text-[var(--color-haram-deep)]">
            {t('zakat.dueNow')}
          </CardContent>
        </Card>
      ) : null}

      <AssetEditor assets={assets} onChange={reload} />

      <div>
        <div className="mb-3 text-sm font-semibold text-slate-700">{t('zakat.history')}</div>
        <HistoryList history={history} />
      </div>

      {/* Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('zakat.markPaid')}</DialogTitle>
            <DialogDescription>{t('zakat.sacred')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t('zakat.paidAmount')} (DT)</Label>
              <Input
                type="text"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                dir="ltr"
                className="h-11 text-base sm:h-10 sm:text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t('zakat.note')}</Label>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="h-11 text-base sm:h-10 sm:text-sm"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="accent" onClick={() => void onPay()} disabled={saving || !amount}>
              {saving ? t('common.loading') : t('zakat.markPaid')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
