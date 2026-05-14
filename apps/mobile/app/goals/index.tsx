import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react-native';
import { BackChevron } from '@/components/ui/BackChevron';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { listGoals } from '@/lib/api/goals';
import { asMillimesNumber, formatDT } from '@/lib/money';
import type { SavingsGoal } from '@zubbi/types';

export default function GoalsListScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const router = useRouter();
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const g = await listGoals();
      setGoals(g);
    } catch {
      setGoals([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#0F766E" />
        </View>
      </Screen>
    );
  }

  const total = goals.reduce((a, g) => a + asMillimesNumber(g.currentMillimes), 0);

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 80 }}>
        <View className="pt-3 flex-row items-center justify-between mb-3">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white items-center justify-center"
          >
            <BackChevron size={20} color="#334155" />
          </Pressable>
          <Text className="text-xl font-bold text-slate-800">{t('goals.title')}</Text>
          <Pressable
            onPress={() => router.push('/goals/new')}
            className="w-10 h-10 rounded-full bg-primary-700 items-center justify-center"
            accessibilityRole="button"
            accessibilityLabel={t('goals.new')}
          >
            <Plus size={20} color="#FFFFFF" />
          </Pressable>
        </View>

        <Card className="mb-4">
          <Text className="text-xs uppercase text-slate-500">{t('goals.totalSaved')}</Text>
          <Text className="text-2xl font-bold text-slate-800 mt-1">
            {formatDT(total, { locale })}
          </Text>
        </Card>

        {goals.length === 0 ? (
          <Pressable onPress={() => router.push('/goals/new')} className="mt-2">
            <Card className="items-center py-8 border border-dashed border-slate-300">
              <View className="w-12 h-12 rounded-full bg-primary-50 items-center justify-center mb-3">
                <Plus size={22} color="#0F766E" />
              </View>
              <Text className="text-primary-700 font-semibold">
                {t('goals.addFirst')}
              </Text>
              <Text className="text-slate-500 text-xs mt-1 text-center px-4">
                {t('goals.note')}
              </Text>
            </Card>
          </Pressable>
        ) : null}

        {goals.map((g) => {
          const tgt = asMillimesNumber(g.targetMillimes);
          const cur = asMillimesNumber(g.currentMillimes);
          const pct = tgt > 0 ? (cur / tgt) * 100 : 0;
          const reached = tgt > 0 && cur >= tgt;
          return (
            <Link key={g.id} href={{ pathname: '/goals/[id]', params: { id: g.id } }} asChild>
              <Pressable>
                <Card className="mb-3 flex-row items-center">
                  <ProgressRing
                    value={pct}
                    size={96}
                    strokeWidth={10}
                    startColor="#0F766E"
                    endColor="#14B8A6"
                  />
                  <View className="ms-4 flex-1">
                    <View className="flex-row items-center">
                      <Text className="text-slate-800 font-semibold text-base flex-1 me-2" numberOfLines={1}>
                        {g.name}
                      </Text>
                      {reached ? (
                        <View className="rounded-full bg-halal/15 px-2 py-0.5">
                          <Text className="text-halal text-xs font-bold">{t('goals.reached')}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text className="text-slate-500 text-sm mt-1">
                      {formatDT(g.currentMillimes, { locale })} / {formatDT(g.targetMillimes, { locale })}
                    </Text>
                    <Text className="text-primary-700 text-xs mt-2 font-semibold">
                      {t(`goals.templates.${g.template}` as const)}
                    </Text>
                  </View>
                </Card>
              </Pressable>
            </Link>
          );
        })}

        <Text className="text-xs text-slate-500 mt-4 px-2">{t('goals.note')}</Text>
      </ScrollView>
    </Screen>
  );
}
