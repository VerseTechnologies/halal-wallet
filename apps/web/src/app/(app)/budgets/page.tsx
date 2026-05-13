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
      await upsertBudget({
        category,
        month,
        limitMillimes: dtToMillimes(amount),
        rolloverEnabled: false,
      });
      toast.add({ title: t('common.saved'), intent: 'success' });
      setOpen(false);
      setAmount('');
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
          <DialogTrigger asChild>
            <Button>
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
                  <SelectTrigger>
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
                />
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

      {/* List */}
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
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((b) => (
            <BudgetCard key={`${b.category}-${b.month}`} budget={b} />
          ))}
        </div>
      )}
    </div>
  );
}
