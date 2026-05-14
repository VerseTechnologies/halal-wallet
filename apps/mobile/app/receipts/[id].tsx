import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, Pressable, Image, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ImageOff } from 'lucide-react-native';
import { BackChevron } from '@/components/ui/BackChevron';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { getReceipt, applyReceiptAsTransaction } from '@/lib/api/transactions';
import { formatDT } from '@/lib/money';
import { formatDate } from '@/lib/dates';
import { API_BASE_URL, ApiError } from '@/lib/api/client';
import { getAccessToken } from '@/lib/auth/session';
import type { Receipt } from '@zubbi/types';

export default function ReceiptDetailScreen() {
  const { t } = useTranslation();
  const { locale, arabicNumerals } = useLocale();
  const router = useRouter();
  const toast = useToast();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);
  const [applying, setApplying] = useState(false);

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

  // Build the URL for the JWT-protected file route. The local storage driver
  // emits `publicUrl: null` and only stores a relative path (e.g. `userId/file.jpg`);
  // pull bytes via `GET /files/<storagePath>` with the bearer header.
  const imageSource = useMemo(() => {
    if (!receipt) return null;
    if (receipt.publicUrl) {
      return { uri: receipt.publicUrl } as const;
    }
    if (!receipt.storagePath) return null;
    const token = getAccessToken();
    const headers: Record<string, string> = token
      ? { Authorization: `Bearer ${token}`, Accept: receipt.mimeType || 'image/*' }
      : { Accept: receipt.mimeType || 'image/*' };
    return {
      uri: `${API_BASE_URL}/files/${encodeURI(receipt.storagePath)}`,
      headers,
    } as const;
  }, [receipt]);

  const onApply = useCallback(() => {
    if (!receipt) return;
    if (!receipt.ocr) {
      // No OCR — push the user to /transactions/new for manual fill.
      router.push('/(tabs)/transactions/new');
      return;
    }
    const millimes = receipt.ocr.totalMillimes;
    if (!receipt.ocr.merchant || !millimes) {
      toast.show('warning', t('receipts.failedBody'));
      return;
    }
    Alert.alert(
      t('receipts.saveAsTransaction'),
      `${receipt.ocr.merchant} · ${formatDT(millimes, { locale, arabicNumerals })}`,
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.confirm'),
          onPress: async () => {
            setApplying(true);
            try {
              await applyReceiptAsTransaction(receipt.id);
              toast.show('success', t('receipts.saved'));
              router.replace('/(tabs)/transactions');
            } catch (err) {
              toast.show(
                'error',
                err instanceof ApiError ? err.message : t('common.errorTitle'),
              );
            } finally {
              setApplying(false);
            }
          },
        },
      ],
    );
  }, [arabicNumerals, locale, receipt, router, t, toast]);

  if (loading || !receipt) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#0F766E" />
        </View>
      </Screen>
    );
  }

  const ocr = receipt.ocr;
  const ocrPending = receipt.ocrStatus === 'pending' || receipt.ocrStatus === 'processing';
  const ocrFailed = receipt.ocrStatus === 'failed';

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

        {/* Image preview */}
        <Card padded={false} className="mb-4 overflow-hidden">
          {imageSource && !imageFailed ? (
            <Image
              accessibilityLabel={t('receipts.preview')}
              source={imageSource}
              style={{ width: '100%', aspectRatio: 0.72, backgroundColor: '#F1F5F9' }}
              resizeMode="contain"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <View className="aspect-[3/4] items-center justify-center bg-slate-100">
              <ImageOff size={32} color="#94A3B8" />
              <Text className="text-slate-500 text-sm mt-2">{t('receipts.previewMissing')}</Text>
            </View>
          )}
        </Card>

        {ocrPending ? (
          <Card className="mb-4 flex-row items-center">
            <ActivityIndicator color="#0F766E" />
            <View className="ms-3 flex-1">
              <Text className="text-slate-800 font-semibold">{t('receipts.pendingTitle')}</Text>
              <Text className="text-slate-500 text-xs mt-0.5">{t('receipts.pendingBody')}</Text>
            </View>
          </Card>
        ) : null}

        {ocrFailed ? (
          <Card className="mb-4 bg-red-50">
            <Text className="text-red-800 font-semibold mb-1">{t('receipts.failedTitle')}</Text>
            <Text className="text-red-700 text-xs">{t('receipts.failedBody')}</Text>
          </Card>
        ) : null}

        {/* OCR detail */}
        {ocr ? (
          <Card className="mb-4">
            <Text className="text-xs uppercase text-slate-500">{t('transactions.merchant')}</Text>
            <Text className="text-xl font-bold text-slate-800 mt-1">
              {ocr.merchant || '—'}
            </Text>
            <View className="h-px bg-slate-100 my-3" />
            <View className="flex-row justify-between mb-2">
              <Text className="text-slate-500 text-xs uppercase tracking-wide">
                {t('transactions.amount')}
              </Text>
              <Text className="text-slate-800 font-semibold">
                {formatDT(ocr.totalMillimes, { locale, arabicNumerals })}
              </Text>
            </View>
            <View className="flex-row justify-between mb-2">
              <Text className="text-slate-500 text-xs uppercase tracking-wide">
                {t('transactions.date')}
              </Text>
              <Text className="text-slate-800 font-semibold">
                {ocr.date ? formatDate(ocr.date, locale) : '—'}
              </Text>
            </View>
            {ocr.category ? (
              <View className="flex-row justify-between mb-2">
                <Text className="text-slate-500 text-xs uppercase tracking-wide">
                  {t('transactions.category')}
                </Text>
                <Text className="text-slate-800 font-semibold">
                  {t(`categories.${ocr.category}` as const)}
                </Text>
              </View>
            ) : null}
            <View className="flex-row justify-between">
              <Text className="text-slate-500 text-xs uppercase tracking-wide">
                {t('receipts.confidence')}
              </Text>
              <Text className="text-slate-800 font-semibold">
                {Math.round((ocr.confidence ?? 0) * 100)}%
              </Text>
            </View>
          </Card>
        ) : null}

        {ocr?.lineItems?.length ? (
          <Card className="mb-4">
            <Text className="text-slate-800 font-semibold mb-3">{t('receipts.items')}</Text>
            {ocr.lineItems.map((li, i) => (
              <View key={i} className="flex-row justify-between py-1">
                <Text className="text-slate-700 flex-1 me-3" numberOfLines={1}>
                  {li.name}
                </Text>
                <Text className="text-slate-800 font-semibold">
                  {formatDT(li.totalMillimes, { locale, arabicNumerals, showCurrency: false })}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}

        {ocr ? (
          <Button
            label={t('receipts.saveAsTransaction')}
            loading={applying}
            onPress={onApply}
            fullWidth
            size="lg"
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}
