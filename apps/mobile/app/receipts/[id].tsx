import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BackChevron } from '@/components/ui/BackChevron';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { getReceipt } from '@/lib/api/transactions';
import { formatDT } from '@/lib/money';
import type { Receipt } from '@zubbi/types';

export default function ReceiptDetailScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      setReceipt(await getReceipt(id));
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading || !receipt) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#0F766E" />
        </View>
      </Screen>
    );
  }

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}>
        <View className="pt-3 flex-row items-center mb-4">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white items-center justify-center"
          >
            <BackChevron size={20} color="#334155" />
          </Pressable>
          <Text className="text-xl font-bold text-slate-800 ms-3">{t('receipts.title')}</Text>
        </View>

        <Card className="mb-4">
          <Text className="text-xs uppercase text-slate-500">{t('transactions.merchant')}</Text>
          <Text className="text-xl font-bold text-slate-800 mt-1">
            {receipt.ocr?.merchant ?? '—'}
          </Text>
          <Text className="text-slate-500 mt-1">
            {receipt.ocr?.totalMillimes != null
              ? formatDT(receipt.ocr.totalMillimes, { locale })
              : '—'}
          </Text>
        </Card>

        {receipt.ocr?.lineItems?.length ? (
          <Card className="mb-4">
            <Text className="text-slate-800 font-semibold mb-3">{t('receipts.items')}</Text>
            {receipt.ocr.lineItems.map((li, i) => (
              <View key={i} className="flex-row justify-between py-1">
                <Text className="text-slate-700 flex-1 me-3" numberOfLines={1}>
                  {li.name}
                </Text>
                <Text className="text-slate-800 font-semibold">
                  {formatDT(li.totalMillimes, { locale, showCurrency: false })}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}
