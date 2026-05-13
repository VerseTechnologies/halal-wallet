import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Screen } from '@/components/ui/Screen';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { OcrCaptureSheet } from '@/components/transactions/OcrCaptureSheet';
import { createTransaction } from '@/lib/api/transactions';
import { listAccounts } from '@/lib/api/accounts';
import { parseDtToMillimes } from '@/lib/money';
import { formatDate, todayIso } from '@/lib/dates';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import type { Account, Category, Receipt, TransactionType } from '@zubbi/types';
import { cn } from '@/lib/utils';
import { Calendar } from 'lucide-react-native';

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

/** Build an ISO string anchored at local noon to avoid TZ off-by-one. */
function localNoonIso(d: Date): string {
  const noon = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
  return noon.toISOString();
}

export default function NewTransactionScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const router = useRouter();
  const toast = useToast();

  const [mode, setMode] = useState<'manual' | 'scan'>('manual');
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('other');
  const [type, setType] = useState<TransactionType>('spend');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState<Date>(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    listAccounts()
      .then((list) => {
        if (!mounted) return;
        setAccounts(list);
        if (list.length > 0 && list[0]) setAccountId(list[0].id);
      })
      .catch(() => {
        /* no accounts yet — manual transactions still work with accountId=null */
      });
    return () => {
      mounted = false;
    };
  }, []);

  function onReceipt(receipt: Receipt) {
    setReceiptId(receipt.id);
    if (receipt.ocr) {
      setMerchant(receipt.ocr.merchant);
      setAmount(String(Math.abs(receipt.ocr.totalMillimes) / 1000));
      if (receipt.ocr.category) setCategory(receipt.ocr.category);
      if (receipt.ocr.date) {
        // OCR may return "2026-05-13" (no offset). Anchor at local noon.
        const parsed = new Date(receipt.ocr.date);
        if (!Number.isNaN(parsed.getTime())) setDate(parsed);
      }
    }
    setMode('manual');
    toast.show('success', t('common.success'));
  }

  async function save() {
    if (!merchant || !amount) {
      toast.show('warning', t('common.error'));
      return;
    }
    const millimes = parseDtToMillimes(amount);
    if (millimes <= 0) {
      toast.show('warning', t('common.error'));
      return;
    }
    setSubmitting(true);
    try {
      await createTransaction({
        accountId: accountId ?? null,
        merchant,
        description,
        amountMillimes: type === 'spend' ? -Math.abs(millimes) : Math.abs(millimes),
        type,
        category,
        source: receiptId ? 'ocr' : 'manual',
        receiptId: receiptId ?? undefined,
        date: localNoonIso(date),
      });
      router.back();
    } catch (err) {
      toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen scrollable keyboard>
      <View className="pt-2">
        <Text className="text-2xl font-bold text-slate-800 mb-4">{t('transactions.newTitle')}</Text>

        <View className="flex-row bg-slate-100 rounded-full p-1 mb-5">
          <Pressable
            onPress={() => setMode('manual')}
            className={cn(
              'flex-1 py-2 rounded-full',
              mode === 'manual' ? 'bg-white shadow-sm' : '',
            )}
          >
            <Text
              className={cn(
                'text-center font-semibold',
                mode === 'manual' ? 'text-primary-700' : 'text-slate-500',
              )}
            >
              {t('transactions.manual')}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('scan')}
            className={cn(
              'flex-1 py-2 rounded-full',
              mode === 'scan' ? 'bg-white shadow-sm' : '',
            )}
          >
            <Text
              className={cn(
                'text-center font-semibold',
                mode === 'scan' ? 'text-primary-700' : 'text-slate-500',
              )}
            >
              {t('transactions.scan')}
            </Text>
          </Pressable>
        </View>

        {mode === 'scan' ? (
          <OcrCaptureSheet onReady={onReceipt} />
        ) : (
          <View className="gap-4">
            <View className="flex-row gap-2">
              <Pressable
                onPress={() => setType('spend')}
                className={cn(
                  'flex-1 py-3 rounded-2xl items-center',
                  type === 'spend'
                    ? 'bg-slate-100 border border-slate-300'
                    : 'bg-white border border-slate-200',
                )}
              >
                <Text
                  className={cn(
                    'font-semibold',
                    type === 'spend' ? 'text-slate-800' : 'text-slate-600',
                  )}
                >
                  {t('transactions.spend')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setType('income')}
                className={cn(
                  'flex-1 py-3 rounded-2xl items-center',
                  type === 'income' ? 'bg-halal/10 border border-halal' : 'bg-white border border-slate-200',
                )}
              >
                <Text className={cn('font-semibold', type === 'income' ? 'text-emerald-700' : 'text-slate-600')}>
                  {t('transactions.income')}
                </Text>
              </Pressable>
            </View>
            <Input label={t('transactions.merchant')} value={merchant} onChangeText={setMerchant} />
            <Input
              label={t('transactions.amount')}
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />
            <Select
              label={t('transactions.category')}
              value={category}
              options={CATEGORIES.map((c) => ({ value: c, label: t(`categories.${c}` as const) }))}
              onChange={(v) => setCategory(v as Category)}
            />
            {accounts.length > 0 && accounts[0] ? (
              <Select
                label={t('transactions.account' as const)}
                value={accountId ?? accounts[0].id}
                options={accounts.map((a) => ({ value: a.id, label: a.name }))}
                onChange={(v) => setAccountId(v)}
              />
            ) : null}
            <View>
              <Text className="text-slate-700 mb-1.5 text-sm font-medium">
                {t('transactions.date')}
              </Text>
              <Pressable
                onPress={() => setShowPicker(true)}
                className="bg-white border border-slate-200 rounded-2xl px-4 py-3 flex-row items-center"
              >
                <Calendar size={18} color="#0F766E" />
                <Text className="ms-2 text-base text-slate-800">
                  {formatDate(date.toISOString(), locale)}
                </Text>
              </Pressable>
              {showPicker ? (
                <DateTimePicker
                  value={date}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'inline' : 'default'}
                  maximumDate={new Date()}
                  onChange={(event, selected) => {
                    if (Platform.OS !== 'ios') setShowPicker(false);
                    if (event.type === 'dismissed') return;
                    if (selected) setDate(selected);
                  }}
                />
              ) : null}
              {Platform.OS === 'ios' && showPicker ? (
                <View className="mt-2 items-end">
                  <Button label={t('common.done')} variant="ghost" onPress={() => setShowPicker(false)} />
                </View>
              ) : null}
            </View>
            <Input
              label={t('transactions.description')}
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={3}
            />
            <Button label={t('common.save')} loading={submitting} onPress={save} fullWidth size="lg" />
          </View>
        )}
      </View>
      {/* spacer to keep last button reachable above keyboard on small phones */}
      <ScrollView style={{ height: 0 }} />
    </Screen>
  );
}
