import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Link } from 'expo-router';
import { Plus, Search } from 'lucide-react-native';
import { Screen } from '@/components/ui/Screen';
import { TransactionList } from '@/components/transactions/TransactionList';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Sheet, type SheetHandle } from '@/components/ui/Sheet';
import { useToast } from '@/components/ui/Toast';
import { listTransactions, overrideClassification } from '@/lib/api/transactions';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { useAuth } from '@/lib/auth/context';
import type { HalalStatus, Transaction } from '@zubbi/types';

export default function TransactionsScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { profile } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState<Transaction | null>(null);
  const sheetRef = useRef<SheetHandle>(null);

  const openReclassify = useCallback((tx: Transaction) => {
    setTarget(tx);
    sheetRef.current?.open();
  }, []);

  const applyOverride = useCallback(
    async (status: HalalStatus) => {
      if (!target) return;
      sheetRef.current?.close();
      try {
        const updated = await overrideClassification(target.id, { status });
        setItems((prev) => prev.map((tx) => (tx.id === updated.id ? updated : tx)));
        toast.show('success', t('common.success'));
      } catch (err) {
        toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
      } finally {
        setTarget(null);
      }
    },
    [t, target, toast],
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
      <Sheet ref={sheetRef} snapPoints={['38%']} onClose={() => setTarget(null)}>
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
