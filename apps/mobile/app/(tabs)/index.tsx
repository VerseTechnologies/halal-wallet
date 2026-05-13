import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { HealthScoreCard } from '@/components/health/HealthScoreCard';
import { HalalPie } from '@/components/charts/HalalPie';
import { CategoryBars } from '@/components/charts/CategoryBars';
import { useAuth } from '@/lib/auth/context';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { getHealthScore } from '@/lib/api/health';
import { listTransactions } from '@/lib/api/transactions';
import { asMillimesNumber, formatDT } from '@/lib/money';
import type { HealthScore, Transaction } from '@zubbi/types';

export default function DashboardScreen() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { locale } = useLocale();
  const [score, setScore] = useState<HealthScore | null>(null);
  const [recent, setRecent] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [s, list] = await Promise.allSettled([
        getHealthScore(),
        listTransactions({ limit: 80 }),
      ]);
      if (s.status === 'fulfilled') setScore(s.value);
      if (list.status === 'fulfilled') setRecent(list.value.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common.errorTitle'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const monthMetrics = useMemo(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    let income = 0;
    let spend = 0;
    const byStatus = { halal: 0, doubtful: 0, haram: 0 };
    const byCategory = new Map<string, number>();
    for (const tx of recent) {
      if (!tx.date.startsWith(ym)) continue;
      const abs = Math.abs(asMillimesNumber(tx.amountMillimes));
      if (tx.type === 'income') income += abs;
      else {
        spend += abs;
        byStatus[tx.halalStatus] += abs;
        byCategory.set(tx.category, (byCategory.get(tx.category) ?? 0) + abs);
      }
    }
    const topCats = Array.from(byCategory.entries())
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([cat, m]) => ({ label: t(`categories.${cat}` as const), millimes: m }));
    return { income, spend, net: income - spend, byStatus, topCats };
  }, [recent, t]);

  const firstName = (user?.email ?? '').split('@')[0] || t('dashboard.friend');

  if (loading) {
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
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32 }}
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
      >
        <View className="pt-3 mb-3">
          <Text className="text-slate-500 text-sm">{t('dashboard.salam')}</Text>
          <Text className="text-2xl font-bold text-slate-800">
            {t('dashboard.greeting', { name: firstName })}
          </Text>
        </View>

        {score ? <HealthScoreCard score={score} /> : null}

        <View className="flex-row gap-3 mb-4">
          <Card className="flex-1">
            <Text className="text-xs text-slate-500 uppercase">{t('dashboard.incomeThisMonth')}</Text>
            <Text className="text-lg font-bold text-emerald-600 mt-1">
              {formatDT(monthMetrics.income, { locale })}
            </Text>
          </Card>
          <Card className="flex-1">
            <Text className="text-xs text-slate-500 uppercase">{t('dashboard.spendThisMonth')}</Text>
            <Text className="text-lg font-bold text-slate-800 mt-1">
              {formatDT(monthMetrics.spend, { locale })}
            </Text>
          </Card>
        </View>
        <Card className="mb-4">
          <Text className="text-xs text-slate-500 uppercase">{t('dashboard.net')}</Text>
          <Text
            className={`text-2xl font-bold mt-1 ${monthMetrics.net >= 0 ? 'text-emerald-600' : 'text-haram'}`}
          >
            {formatDT(monthMetrics.net, { locale, signed: true })}
          </Text>
        </Card>

        <Card className="mb-4">
          <Text className="text-base font-semibold text-slate-800 mb-3">{t('dashboard.halalSplit')}</Text>
          <HalalPie
            data={[
              { key: 'halal', value: monthMetrics.byStatus.halal, label: t('transactions.halal') },
              { key: 'doubtful', value: monthMetrics.byStatus.doubtful, label: t('transactions.doubtful') },
              { key: 'haram', value: monthMetrics.byStatus.haram, label: t('transactions.haram') },
            ]}
          />
        </Card>

        <Card className="mb-4">
          <Text className="text-base font-semibold text-slate-800 mb-3">{t('dashboard.topCategories')}</Text>
          {monthMetrics.topCats.length === 0 ? (
            <Text className="text-slate-500 text-sm">—</Text>
          ) : (
            <CategoryBars rows={monthMetrics.topCats} locale={locale} />
          )}
        </Card>

        {error ? <Text className="text-haram text-sm mt-2">{error}</Text> : null}
      </ScrollView>
    </Screen>
  );
}
