'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger, SheetFooter } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { addContribution } from '@/lib/api/goals';
import { dtToMillimes } from '@/lib/money';
import { ApiError } from '@/lib/api/client';

export function ContributionSheet({
  goalId,
  onAdded,
}: {
  goalId: string;
  onAdded?: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [open, setOpen] = React.useState(false);
  const [amount, setAmount] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  async function submit() {
    setSaving(true);
    try {
      await addContribution(goalId, dtToMillimes(amount));
      toast.add({ title: t('common.saved'), intent: 'success' });
      setAmount('');
      setOpen(false);
      onAdded?.();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'goal_overflow') {
        toast.add({
          title: t('goals.overflowToast'),
          intent: 'warning',
        });
      } else {
        toast.add({
          title: t('common.error'),
          description: err instanceof ApiError ? err.message : undefined,
          intent: 'error',
        });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button>
          <Plus className="h-4 w-4" />
          {t('goals.contribute')}
        </Button>
      </SheetTrigger>
      <SheetContent side="end">
        <SheetHeader>
          <SheetTitle>{t('goals.contribute')}</SheetTitle>
        </SheetHeader>
        <div className="space-y-3 py-4">
          <div className="space-y-1.5">
            <Label>{t('transactions.amount')}</Label>
            <Input
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              dir="ltr"
            />
          </div>
        </div>
        <SheetFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => void submit()} disabled={saving || !amount}>
            {saving ? t('common.loading') : t('common.save')}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
