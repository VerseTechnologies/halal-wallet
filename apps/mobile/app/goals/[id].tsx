import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BackChevron } from '@/components/ui/BackChevron';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { useToast } from '@/components/ui/Toast';
import { addContribution, getGoal } from '@/lib/api/goals';
import { asMillimesNumber, formatDT, parseDtToMillimes } from '@/lib/money';
import type { SavingsGoal } from '@zubbi/types';

export default function GoalDetailScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();

  const [goal, setGoal] = useState<SavingsGoal | null>(null);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const g = await getGoal(id);
      setGoal(g);
    } catch (err) {
      toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    load();
  }, [load]);

  async function contribute() {
    if (!id || !amount) return;
    setSubmitting(true);
    try {
      await addContribution(id, { amountMillimes: parseDtToMillimes(amount), source: 'manual' });
      setAmount('');
      toast.show('success', t('common.success'));
      await load();
    } catch (err) {
      toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || !goal) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#0F766E" />
        </View>
      </Screen>
    );
  }

  const tgt = asMillimesNumber(goal.targetMillimes);
  const cur = asMillimesNumber(goal.currentMillimes);
  const pct = tgt > 0 ? (cur / tgt) * 100 : 0;

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 80 }}>
        <View className="pt-3 flex-row items-center mb-4">
          <Pressable
            onPress={() => router.back()}
            className="w-10 h-10 rounded-full bg-white items-center justify-center"
          >
            <BackChevron size={20} color="#334155" />
          </Pressable>
          <Text className="text-xl font-bold text-slate-800 ms-3 flex-1" numberOfLines={1}>
            {goal.name}
          </Text>
        </View>

        <Card className="mb-4 items-center">
          <ProgressRing value={pct} size={200} strokeWidth={14} />
          <Text className="text-slate-500 mt-2">
            {formatDT(goal.currentMillimes, { locale })} / {formatDT(goal.targetMillimes, { locale })}
          </Text>
        </Card>

        <Card className="mb-4">
          <Text className="text-slate-800 font-semibold mb-3">{t('goals.contribution')}</Text>
          <Input
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0"
          />
          <View className="mt-3">
            <Button label={t('common.save')} loading={submitting} onPress={contribute} fullWidth />
          </View>
        </Card>

        <Text className="text-xs text-slate-500 px-2">{t('goals.note')}</Text>
      </ScrollView>
    </Screen>
  );
}
