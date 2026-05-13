import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/ui/Screen';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { OcrCaptureSheet } from '@/components/transactions/OcrCaptureSheet';
import { createTransaction } from '@/lib/api/transactions';
import { parseDtToMillimes } from '@/lib/money';
import { todayIso } from '@/lib/dates';
import type { Category, Receipt, TransactionType } from '@zubbi/types';
import { cn } from '@/lib/utils';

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

export default function NewTransactionScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();

  const [mode, setMode] = useState<'manual' | 'scan'>('manual');
  const [merchant, setMerchant] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('other');
  const [type, setType] = useState<TransactionType>('spend');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(todayIso());
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function onReceipt(receipt: Receipt) {
    setReceiptId(receipt.id);
    if (receipt.ocr) {
      setMerchant(receipt.ocr.merchant);
      setAmount(String(Math.abs(receipt.ocr.totalMillimes) / 1000));
      if (receipt.ocr.category) setCategory(receipt.ocr.category);
      if (receipt.ocr.date) setDate(receipt.ocr.date);
    }
    setMode('manual');
    toast.show('success', t('common.success'));
  }

  async function save() {
    if (!merchant || !amount) {
      toast.show('warning', t('common.error'));
      return;
    }
    setSubmitting(true);
    try {
      const millimes = parseDtToMillimes(amount);
      await createTransaction({
        merchant,
        description,
        amountMillimes: type === 'spend' ? -Math.abs(millimes) : Math.abs(millimes),
        type,
        category,
        source: receiptId ? 'ocr' : 'manual',
        receiptId: receiptId ?? undefined,
        date,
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
                  type === 'spend' ? 'bg-haram/10 border border-haram' : 'bg-white border border-slate-200',
                )}
              >
                <Text className={cn('font-semibold', type === 'spend' ? 'text-haram' : 'text-slate-600')}>
                  {t('transactions.spend')}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setType('income')}
                className={cn(
                  'flex-1 py-3 rounded-2xl items-center',
                  type === 'income' ? 'bg-emerald-50 border border-emerald-500' : 'bg-white border border-slate-200',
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
    </Screen>
  );
}
