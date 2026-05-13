import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Plus, ChevronLeft } from 'lucide-react-native';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { listGoals } from '@/lib/api/goals';
import { formatDT } from '@/lib/money';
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

  const total = goals.reduce((a, g) => a + g.currentMillimes, 0);

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 80 }}>
        <View className="pt-3 flex-row items-center justify-between mb-3">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white items-center justify-center"
          >
            <ChevronLeft size={20} color="#334155" />
          </Pressable>
          <Text className="text-xl font-bold text-slate-800">{t('goals.title')}</Text>
          <View className="w-10 h-10 rounded-full bg-primary-700 items-center justify-center">
            <Plus size={20} color="#FFFFFF" />
          </View>
        </View>

        <Card className="mb-4">
          <Text className="text-xs uppercase text-slate-500">Total saved</Text>
          <Text className="text-2xl font-bold text-slate-800 mt-1">
            {formatDT(total, { locale })}
          </Text>
        </Card>

        {goals.map((g) => {
          const pct = g.targetMillimes > 0 ? (g.currentMillimes / g.targetMillimes) * 100 : 0;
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
                  <View className="ml-4 flex-1">
                    <Text className="text-slate-800 font-semibold text-base">{g.name}</Text>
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
