'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Receipt, PenLine } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { OcrUploader } from '@/components/transactions/ocr-uploader';
import { useToast } from '@/components/ui/toast';
import { createTransaction } from '@/lib/api/transactions';
import { listAccounts } from '@/lib/api/accounts';
import { ApiError } from '@/lib/api/client';
import { dtToMillimes } from '@/lib/money';
import type {
  Account,
  Category,
  CreateTransactionRequest,
  Receipt as ReceiptT,
  TransactionType,
} from '@zubbi/types';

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

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Anchor the date string "YYYY-MM-DD" at local noon to avoid TZ flips. */
function dateStringToIsoNoon(date: string): string {
  const d = new Date(date);
  d.setUTCHours(12, 0, 0, 0);
  return d.toISOString();
}

export default function NewTransactionPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const search = useSearchParams();
  const toast = useToast();

  const initialTab = search.get('tab') === 'ocr' ? 'ocr' : 'manual';
  const [tab, setTab] = React.useState<string>(initialTab);

  const [merchant, setMerchant] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [amount, setAmount] = React.useState('');
  const [date, setDate] = React.useState(todayIso());
  const [type, setType] = React.useState<TransactionType>('spend');
  const [category, setCategory] = React.useState<Category>('other');
  const [receiptId, setReceiptId] = React.useState<string | null>(null);
  const [accounts, setAccounts] = React.useState<Account[]>([]);
  const [accountId, setAccountId] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await listAccounts();
        if (cancelled) return;
        setAccounts(list);
        const first = list[0];
        if (first && !accountId) setAccountId(first.id);
      } catch {
        if (!cancelled) setAccounts([]);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyOcr(r: ReceiptT) {
    if (r.ocr) {
      setMerchant(r.ocr.merchant ?? '');
      setAmount(String((r.ocr.totalMillimes ?? 0) / 1000));
      if (r.ocr.date) setDate(r.ocr.date.slice(0, 10));
      if (r.ocr.category) setCategory(r.ocr.category);
    }
    if (r.id && r.id !== 'local-stub') setReceiptId(r.id);
    setTab('manual');
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const req: CreateTransactionRequest = {
        merchant,
        description,
        amountMillimes: dtToMillimes(amount),
        type,
        category,
        date: dateStringToIsoNoon(date),
        source: receiptId ? 'ocr' : 'manual',
        receiptId,
        accountId: accountId ?? null,
      };
      await createTransaction(req);
      toast.add({ title: t('common.saved'), intent: 'success' });
      router.push('/transactions');
    } catch (err) {
      toast.add({
        title: t('common.couldNotSave'),
        description: err instanceof ApiError ? err.message : undefined,
        intent: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="w-full max-w-2xl space-y-6 md:mx-auto">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
          {t('transactions.addOne')}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {t('transactions.dropOrPick')} · {t('transactions.addManual')}
        </p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="w-full">
          <TabsTrigger value="manual" className="flex-1">
            <PenLine className="h-4 w-4" />
            {t('transactions.addManual')}
          </TabsTrigger>
          <TabsTrigger
            value="ocr"
            className="flex-1 data-[state=inactive]:font-semibold data-[state=inactive]:text-[var(--color-primary)]"
          >
            <Receipt className="h-4 w-4" />
            {t('transactions.addOcr')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="manual">
          <Card>
            <CardContent className="p-4 md:p-6">
              <form className="space-y-4" onSubmit={save}>
                {accounts.length > 0 ? (
                  <div className="space-y-1.5">
                    <Label>{t('transactions.account')}</Label>
                    <Select
                      value={accountId ?? ''}
                      onValueChange={(v) => setAccountId(v || null)}
                    >
                      <SelectTrigger className="h-11 w-full text-base sm:h-10 sm:text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {accounts.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.name}
                            {a.last4 ? ` · ${a.last4}` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                ) : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="merchant">{t('transactions.merchant')}</Label>
                    <Input
                      id="merchant"
                      value={merchant}
                      onChange={(e) => setMerchant(e.target.value)}
                      required
                      className="h-11 w-full text-base sm:h-10 sm:text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="amount">{t('transactions.amount')}</Label>
                    <Input
                      id="amount"
                      type="text"
                      inputMode="decimal"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      required
                      dir="ltr"
                      className="h-11 w-full text-base sm:h-10 sm:text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="date">{t('transactions.date')}</Label>
                    <Input
                      id="date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      dir="ltr"
                      className="h-11 w-full text-base sm:h-10 sm:text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t('transactions.type')}</Label>
                    <Select value={type} onValueChange={(v) => setType(v as TransactionType)}>
                      <SelectTrigger className="h-11 w-full text-base sm:h-10 sm:text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="spend">{t('transactions.spend')}</SelectItem>
                        <SelectItem value="income">{t('transactions.income')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>{t('transactions.category')}</Label>
                  <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
                    <SelectTrigger className="h-11 w-full text-base sm:h-10 sm:text-sm">
                      <SelectValue placeholder={t('transactions.selectCategory')} />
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
                  <Label htmlFor="desc">{t('transactions.description')}</Label>
                  <Input
                    id="desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder=""
                    className="h-11 w-full text-base sm:h-10 sm:text-sm"
                  />
                </div>

                <div className="flex flex-col-reverse items-stretch gap-2 sm:flex-row sm:items-center sm:justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => router.push('/transactions')}
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                    {saving ? t('common.loading') : t('transactions.save')}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ocr">
          <OcrUploader onResult={applyOcr} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
