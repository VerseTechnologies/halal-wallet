import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Link } from 'expo-router';
import { Plus, Search } from 'lucide-react-native';
import { Screen } from '@/components/ui/Screen';
import { TransactionList } from '@/components/transactions/TransactionList';
import { HalalBadge } from '@/components/ui/Badge';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Sheet, type SheetHandle } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';
import { listTransactions, overrideClassification } from '@/lib/api/transactions';
import { formatDate } from '@/lib/dates';
import { formatDT } from '@/lib/money';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { useAuth } from '@/lib/auth/context';
import type { HalalStatus, Transaction } from '@zubbi/types';

export default function TransactionsScreen() {
  const { t } = useTranslation();
  const { locale, arabicNumerals } = useLocale();
  const { profile } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState<Transaction | null>(null);
  const [detail, setDetail] = useState<Transaction | null>(null);
  const reclassifySheetRef = useRef<SheetHandle>(null);
  const detailSheetRef = useRef<SheetHandle>(null);

  const openReclassify = useCallback((tx: Transaction) => {
    setTarget(tx);
    reclassifySheetRef.current?.open();
  }, []);

  const openDetail = useCallback((tx: Transaction) => {
    setDetail(tx);
    detailSheetRef.current?.open();
  }, []);

  const reclassifyFromDetail = useCallback(() => {
    if (!detail) return;
    detailSheetRef.current?.close();
    // Defer open by one frame so the previous sheet fully closes first.
    requestAnimationFrame(() => {
      setTarget(detail);
      reclassifySheetRef.current?.open();
    });
  }, [detail]);

  const applyOverride = useCallback(
    async (status: HalalStatus) => {
      if (!target) return;
      reclassifySheetRef.current?.close();
      try {
        const updated = await overrideClassification(target.id, { status });
        setItems((prev) => prev.map((tx) => (tx.id === updated.id ? updated : tx)));
        // If we opened the detail sheet for this same row, refresh its snapshot too.
        if (detail?.id === updated.id) setDetail(updated);
        toast.show('success', t('common.success'));
      } catch (err) {
        toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
      } finally {
        setTarget(null);
      }
    },
    [detail?.id, t, target, toast],
  );

  const load = useCallback(async () => {
    try {
      const res = await listTransactions({ search: search || undefined, limit: 100 });
      setItems(res.items);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  // Debounce the search refetch so we don't hammer the API on every keystroke.
  useEffect(() => {
    const id = setTimeout(() => {
      load();
    }, 350);
    return () => clearTimeout(id);
  }, [search, load]);

  const header = (
    <View>
      <View className="pt-3 pb-2 flex-row items-center justify-between">
        <Text className="text-2xl font-bold text-slate-800">{t('transactions.title')}</Text>
        <Link href="/(tabs)/transactions/new" asChild>
          <Pressable className="w-10 h-10 rounded-full bg-primary-700 items-center justify-center">
            <Plus size={20} color="#FFFFFF" />
          </Pressable>
        </Link>
      </View>
      <View className="mb-2">
        <Input
          placeholder={t('common.search')}
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          returnKeyType="search"
        />
      </View>
    </View>
  );

  return (
    <Screen padded={false}>
      <View className="flex-1 px-5">
        {loading ? (
          <View className="flex-1">
            {header}
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator color="#0F766E" />
            </View>
          </View>
        ) : items.length === 0 ? (
          <View className="flex-1">
            {header}
            <View className="flex-1 items-center justify-center px-8">
              <View className="w-16 h-16 rounded-full bg-primary-50 items-center justify-center mb-3">
                <Search size={24} color="#0F766E" />
              </View>
              <Text className="text-slate-500 text-center">{t('transactions.empty')}</Text>
            </View>
          </View>
        ) : (
          <TransactionList
            items={items}
            locale={locale}
            showStatus={profile?.classificationStrictness !== 'track_only'}
            listHeader={header}
            onPressItem={openDetail}
            onLongPressItem={openReclassify}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  load();
                }}
                tintColor="#0F766E"
              />
            }
          />
        )}
      </View>

      {/* Detail sheet (tap row → see what the classifier saw) */}
      <Sheet ref={detailSheetRef} snapPoints={['72%']} onClose={() => setDetail(null)}>
        {detail ? (
          <ScrollView showsVerticalScrollIndicator={false}>
            <View className="flex-row items-start justify-between mb-3">
              <View className="flex-1 me-2">
                <Text className="text-xl font-bold text-slate-800" numberOfLines={2}>
                  {detail.merchant}
                </Text>
                <Text className="text-slate-500 text-xs mt-0.5">
                  {formatDate(detail.date, locale)}
                </Text>
              </View>
              {profile?.classificationStrictness !== 'track_only' ? (
                <HalalBadge status={detail.halalStatus} size="md" />
              ) : null}
            </View>

            <View className="flex-row items-center mb-4">
              <Text
                className={`text-2xl font-bold ${
                  detail.type === 'income' ? 'text-emerald-600' : 'text-slate-800'
                }`}
              >
                {detail.type === 'income' ? '+' : '−'}
                {'‎'}
                {formatDT(Math.abs(Number(detail.amountMillimes)), {
                  locale,
                  arabicNumerals,
                })}
              </Text>
            </View>

            <View className="bg-slate-50 rounded-2xl p-4 mb-3">
              <DetailRow label={t('transactions.category')} value={t(`categories.${detail.category}` as const)} />
              <View className="h-px bg-slate-200 my-2" />
              <DetailRow label={t('transactions.type')} value={t(`transactions.${detail.type}` as const)} />
              {detail.description ? (
                <>
                  <View className="h-px bg-slate-200 my-2" />
                  <DetailRow label={t('transactions.description')} value={detail.description} />
                </>
              ) : null}
            </View>

            {profile?.classificationStrictness !== 'track_only' ? (
              <View
                className={
                  detail.halalStatus === 'haram'
                    ? 'rounded-2xl p-4 mb-3 bg-red-50'
                    : detail.halalStatus === 'doubtful'
                    ? 'rounded-2xl p-4 mb-3 bg-amber-50'
                    : 'rounded-2xl p-4 mb-3 bg-emerald-50'
                }
              >
                <Text
                  className={
                    detail.halalStatus === 'haram'
                      ? 'text-xs uppercase tracking-wide text-red-700 font-bold mb-1'
                      : detail.halalStatus === 'doubtful'
                      ? 'text-xs uppercase tracking-wide text-amber-700 font-bold mb-1'
                      : 'text-xs uppercase tracking-wide text-emerald-700 font-bold mb-1'
                  }
                >
                  {detail.halalStatus === 'haram'
                    ? t('transactions.whyHaram')
                    : detail.halalStatus === 'doubtful'
                    ? t('transactions.whyDoubtful')
                    : t('transactions.whyHalal')}
                </Text>
                <Text
                  className={
                    detail.halalStatus === 'haram'
                      ? 'text-red-800 leading-5'
                      : detail.halalStatus === 'doubtful'
                      ? 'text-amber-800 leading-5'
                      : 'text-emerald-800 leading-5'
                  }
                >
                  {detail.halalReason || t('transactions.noReason')}
                </Text>
              </View>
            ) : null}

            <Button
              label={t('transactions.reclassify')}
              variant="secondary"
              onPress={reclassifyFromDetail}
              fullWidth
            />
          </ScrollView>
        ) : null}
      </Sheet>

      {/* Re-classify sheet (long-press flow + chained from detail) */}
      <Sheet ref={reclassifySheetRef} snapPoints={['38%']} onClose={() => setTarget(null)}>
        <Text className="text-lg font-bold text-slate-800 mb-1">
          {t('transactions.overrideTitle')}
        </Text>
        {target ? (
          <Text className="text-slate-500 text-sm mb-4" numberOfLines={1}>
            {target.merchant}
          </Text>
        ) : null}
        <View className="gap-2">
          <Button label={t('transactions.halal')} variant="primary" onPress={() => applyOverride('halal')} fullWidth />
          <Button label={t('transactions.doubtful')} variant="gold" onPress={() => applyOverride('doubtful')} fullWidth />
          <Button label={t('transactions.haram')} variant="danger" onPress={() => applyOverride('haram')} fullWidth />
        </View>
      </Sheet>
    </Screen>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row justify-between items-start">
      <Text className="text-slate-500 text-xs uppercase tracking-wide me-3">{label}</Text>
      <Text className="text-slate-800 font-medium flex-1 text-end">{value}</Text>
    </View>
  );
}
