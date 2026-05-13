import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, RefreshControl, FlatList, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Link } from 'expo-router';
import { Plus, Search } from 'lucide-react-native';
import { Screen } from '@/components/ui/Screen';
import { TransactionList } from '@/components/transactions/TransactionList';
import { Input } from '@/components/ui/Input';
import { listTransactions } from '@/lib/api/transactions';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import type { Transaction } from '@zubbi/types';

export default function TransactionsScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const [items, setItems] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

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

  return (
    <Screen padded={false}>
      <View className="px-5 pt-3 pb-2 flex-row items-center justify-between">
        <Text className="text-2xl font-bold text-slate-800">{t('transactions.title')}</Text>
        <Link href="/(tabs)/transactions/new" asChild>
          <Pressable className="w-10 h-10 rounded-full bg-primary-700 items-center justify-center">
            <Plus size={20} color="#FFFFFF" />
          </Pressable>
        </Link>
      </View>
      <View className="px-5 mb-2">
        <Input
          placeholder={t('common.search')}
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={load}
          returnKeyType="search"
        />
      </View>
      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#0F766E" />
        </View>
      ) : items.length === 0 ? (
        <View className="flex-1 items-center justify-center px-8">
          <View className="w-16 h-16 rounded-full bg-primary-50 items-center justify-center mb-3">
            <Search size={24} color="#0F766E" />
          </View>
          <Text className="text-slate-500 text-center">{t('transactions.empty')}</Text>
        </View>
      ) : (
        <View className="flex-1 px-5">
          <FlatList
            data={[1]}
            keyExtractor={(i) => String(i)}
            renderItem={() => <TransactionList items={items} locale={locale} />}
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
        </View>
      )}
    </Screen>
  );
}
