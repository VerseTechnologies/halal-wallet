'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import moment from 'moment';
import 'moment/locale/fr';
import 'moment/locale/ar';
import type { Budget, Category } from '@zubbi/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/components/ui/toast';
import { BudgetCard } from '@/components/budgets/budget-card';
import { Skeleton } from '@/components/ui/skeleton';
import { listBudgets, upsertBudget } from '@/lib/api/budgets';
import { dtToMillimes } from '@/lib/money';
import { ApiError } from '@/lib/api/client';
import { useLocale } from '@/components/providers/locale-provider';
import { formatDT } from '@/lib/money';

const CATEGORIES: Category[] = [
  'groceries',
  'restaurants',
  'transport',
  'fuel',
  'utilities',
  'rent',
  'healthcare',
  'education',
  'family',
  'charity',
  'entertainment',
  'subscriptions',
  'shopping',
  'travel',
  'fees',
  'salary',
  'gift',
  'other',
];

function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default function BudgetsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { locale, useArabicNumerals } = useLocale();
  const month = currentMonth();
  const [items, setItems] = React.useState<Budget[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [category, setCategory] = React.useState<Category>('groceries');
  const [amount, setAmount] = React.useState('');
  const [rolloverEnabled, setRolloverEnabled] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await listBudgets(month);
      setItems(data);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync form to the existing budget (if any) when the category changes —
  // so the dialog acts as a single Add/Edit form.
  React.useEffect(() => {
    const existing = items.find((b) => b.category === category);
    if (existing) {
      setAmount((Number(BigInt(existing.limitMillimes as unknown as bigint | number | string)) / 1000).toString());
      setRolloverEnabled(Boolean(existing.rolloverEnabled));
    } else {
      setRolloverEnabled(false);
    }
  }, [category, items]);

  const total = items.reduce(
    (acc, b) => {
      acc.spent += Number(BigInt(b.spentMillimes as unknown as bigint | number | string));
      acc.limit += Number(BigInt(b.limitMillimes as unknown as bigint | number | string));
      return acc;
    },
    { spent: 0, limit: 0 },
  );
  const pct = total.limit > 0 ? Math.min(100, (total.spent / total.limit) * 100) : 0;

  async function submit() {
    setSaving(true);
    try {
      const newLimit = dtToMillimes(amount);
      const previous = items.find((b) => b.category === category);
      const prevLimit = previous
        ? Number(BigInt(previous.limitMillimes as unknown as bigint | number | string))
        : 0;
      const spent = previous
        ? Number(BigInt(previous.spentMillimes as unknown as bigint | number | string))
        : 0;
      const prevPct = prevLimit > 0 ? (spent / prevLimit) * 100 : 0;
      const newPct = newLimit > 0 ? (spent / newLimit) * 100 : 0;
      const crossed80 = prevPct < 80 && newPct >= 80;

      await upsertBudget({
        category,
        month,
        limitMillimes: newLimit,
        rolloverEnabled,
      });
      toast.add({ title: t('common.saved'), intent: 'success' });
      if (crossed80) {
        toast.add({
          title: t('budgets.crossed80Title'),
          description: t('budgets.crossed80Desc'),
          intent: 'warning',
        });
      }
      setOpen(false);
      setAmount('');
      setRolloverEnabled(false);
      await load();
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
            {t('budgets.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {moment(month, 'YYYY-MM').locale(locale).format('MMMM YYYY')}
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          {/* Desktop inline trigger; mobile uses the FAB at the bottom. */}
          <DialogTrigger asChild>
            <Button className="hidden md:inline-flex">
              <Plus className="h-4 w-4" />
              {t('budgets.addBudget')}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('budgets.addBudget')}</DialogTitle>
              <DialogDescription>{month}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>{t('transactions.category')}</Label>
                <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
                  <SelectTrigger className="h-11 text-base sm:h-10 sm:text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {t(`categories.${c}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t('budgets.limit')} (DT)</Label>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                  dir="ltr"
                  className="h-11 text-base sm:h-10 sm:text-sm"
                />
              </div>
              <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900">{t('budgets.rollover')}</div>
                  <p className="mt-0.5 text-xs text-slate-500">{t('budgets.rolloverDesc')}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rolloverEnabled}
                  aria-label={t('budgets.rollover')}
                  onClick={() => setRolloverEnabled((v) => !v)}
                  className={
                    rolloverEnabled
                      ? 'relative inline-flex h-6 w-11 items-center rounded-full bg-[var(--color-primary)] transition-colors'
                      : 'relative inline-flex h-6 w-11 items-center rounded-full bg-slate-300 transition-colors'
                  }
                >
                  <span
                    className={
                      rolloverEnabled
                        ? 'inline-block h-5 w-5 translate-x-5 rounded-full bg-white shadow transition-transform rtl:-translate-x-5'
                        : 'inline-block h-5 w-5 translate-x-1 rounded-full bg-white shadow transition-transform rtl:-translate-x-1'
                    }
                  />
                </button>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button onClick={() => void submit()} disabled={saving || !amount}>
                {saving ? t('common.loading') : t('common.save')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Total */}
      <Card>
        <CardContent className="space-y-3 p-6">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700">{t('budgets.total')}</span>
            <span className="text-slate-500">
              {formatDT(total.spent, locale, { useArabicNumerals })} {t('common.of')}{' '}
              {formatDT(total.limit, locale, { useArabicNumerals })}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-[var(--color-primary)] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* List — single column on mobile (matches native), 2-col tablet, 3-col desktop */}
      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="grid place-items-center px-6 py-12 text-center text-slate-500">
            <p>{t('budgets.empty', { add: `“${t('budgets.addBudget')}”` })}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((b) => (
            <BudgetCard key={`${b.category}-${b.month}`} budget={b} />
          ))}
        </div>
      )}

      {/* Mobile FAB — opens the same Add-Budget dialog. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('budgets.addBudget')}
        className="fixed end-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-[var(--color-primary)] text-white shadow-[0_8px_20px_rgba(15,118,110,0.35)] transition-transform active:scale-95 md:hidden"
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5rem)' }}
      >
        <Plus className="h-6 w-6" />
      </button>
    </div>
  );
}
