'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import type { SavingsGoal, SavingsGoalTemplate } from '@zubbi/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { GoalCard } from '@/components/goals/goal-card';
import { useLocale } from '@/components/providers/locale-provider';
import { createGoal, listGoals } from '@/lib/api/goals';
import { dtToMillimes, formatDT } from '@/lib/money';
import { ApiError } from '@/lib/api/client';

const TEMPLATES: SavingsGoalTemplate[] = [
  'apartment',
  'wedding',
  'hajj_umrah',
  'emergency',
  'education',
  'custom',
];

export default function GoalsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { locale, useArabicNumerals } = useLocale();
  const [items, setItems] = React.useState<SavingsGoal[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [template, setTemplate] = React.useState<SavingsGoalTemplate>('emergency');
  const [target, setTarget] = React.useState('');
  const [monthly, setMonthly] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  async function load() {
    setLoading(true);
    try {
      setItems(await listGoals());
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    void load();
  }, []);

  const totalSaved = items.reduce(
    (s, g) => s + Number(BigInt(g.currentMillimes as unknown as bigint | number | string)),
    0,
  );
  const totalTarget = items.reduce(
    (s, g) => s + Number(BigInt(g.targetMillimes as unknown as bigint | number | string)),
    0,
  );

  async function submit() {
    setSaving(true);
    try {
      await createGoal({
        name,
        template,
        targetMillimes: dtToMillimes(target),
        monthlyContributionMillimes: monthly ? dtToMillimes(monthly) : 0,
      });
      toast.add({ title: t('common.saved'), intent: 'success' });
      setOpen(false);
      setName('');
      setTarget('');
      setMonthly('');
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
            {t('goals.title')}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {t('goals.current')}:{' '}
            <span className="font-medium text-slate-700">
              {formatDT(totalSaved, locale, { useArabicNumerals })}
            </span>{' '}
            / {formatDT(totalTarget, locale, { useArabicNumerals })}
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          {/* Desktop trigger only — phones use the bottom FAB. */}
          <DialogTrigger asChild>
            <Button className="hidden md:inline-flex">
              <Plus className="h-4 w-4" />
              {t('goals.addGoal')}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('goals.addGoal')}</DialogTitle>
              <DialogDescription>{t('goals.notice')}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>{t('goals.name')}</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="h-11 text-base sm:h-10 sm:text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('goals.template')}</Label>
                <Select value={template} onValueChange={(v) => setTemplate(v as SavingsGoalTemplate)}>
                  <SelectTrigger className="h-11 text-base sm:h-10 sm:text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TEMPLATES.map((tpl) => (
                      <SelectItem key={tpl} value={tpl}>
                        {t(`goals.templates.${tpl}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t('goals.target')} (DT)</Label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                    required
                    dir="ltr"
                    className="h-11 text-base sm:h-10 sm:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('goals.monthly')} (DT)</Label>
                  <Input
                    type="text"
                    inputMode="decimal"
                    value={monthly}
                    onChange={(e) => setMonthly(e.target.value)}
                    dir="ltr"
                    className="h-11 text-base sm:h-10 sm:text-sm"
                  />
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button onClick={() => void submit()} disabled={saving || !name || !target}>
                {saving ? t('common.loading') : t('common.save')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-2xl border border-[var(--color-primary-soft)] bg-[var(--color-primary-soft)]/30 px-4 py-3 text-sm text-[var(--color-primary-deep)]">
        {t('goals.notice')}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="grid place-items-center px-6 py-16 text-center text-sm text-slate-500">
            {t('goals.empty', { add: `“${t('goals.addGoal')}”` })}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((g) => (
            <GoalCard key={g.id} goal={g} />
          ))}
        </div>
      )}

      {/* Mobile FAB — opens the same add-goal dialog. */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('goals.addGoal')}
        className="fixed end-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-[var(--color-primary)] text-white shadow-[0_8px_20px_rgba(15,118,110,0.35)] transition-transform active:scale-95 md:hidden"
        style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 5rem)' }}
      >
        <Plus className="h-6 w-6" />
      </button>
    </div>
  );
}
