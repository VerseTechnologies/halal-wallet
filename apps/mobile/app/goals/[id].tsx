import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react-native';
import { BackChevron } from '@/components/ui/BackChevron';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { useToast } from '@/components/ui/Toast';
import {
  addContribution,
  deleteContribution,
  deleteGoal,
  getGoal,
  listContributions,
} from '@/lib/api/goals';
import { ApiError } from '@/lib/api/client';
import { asMillimesNumber, formatDT, parseDtToMillimes } from '@/lib/money';
import { formatDate } from '@/lib/dates';
import type { GoalContribution, SavingsGoal } from '@zubbi/types';

export default function GoalDetailScreen() {
  const { t } = useTranslation();
  const { locale, arabicNumerals } = useLocale();
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();

  const [goal, setGoal] = useState<SavingsGoal | null>(null);
  const [contributions, setContributions] = useState<GoalContribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [deletingGoal, setDeletingGoal] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const [g, c] = await Promise.all([
        getGoal(id),
        listContributions(id).catch(() => [] as GoalContribution[]),
      ]);
      setGoal(g);
      setContributions(c);
    } catch (err) {
      toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
    } finally {
      setLoading(false);
    }
  }, [id, t, toast]);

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
      // Specific handling for the overflow code emitted by the API.
      if (err instanceof ApiError && err.code === 'goal_overflow') {
        toast.show('warning', t('goals.overflowToast'));
      } else {
        toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
      }
    } finally {
      setSubmitting(false);
    }
  }

  function confirmDeleteContribution(c: GoalContribution) {
    Alert.alert(
      t('goals.deleteContributionConfirm'),
      t('goals.deleteContributionBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            if (!id) return;
            try {
              await deleteContribution(id, c.id);
              toast.show('success', t('common.success'));
              await load();
            } catch (err) {
              toast.show(
                'error',
                err instanceof Error ? err.message : t('common.errorTitle'),
              );
            }
          },
        },
      ],
    );
  }

  function confirmDeleteGoal() {
    Alert.alert(t('goals.deleteGoalConfirm'), t('goals.deleteGoalBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          if (!id) return;
          setDeletingGoal(true);
          try {
            await deleteGoal(id);
            toast.show('success', t('common.success'));
            router.replace('/goals');
          } catch (err) {
            toast.show(
              'error',
              err instanceof Error ? err.message : t('common.errorTitle'),
            );
          } finally {
            setDeletingGoal(false);
          }
        },
      },
    ]);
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
  const reached = tgt > 0 && cur >= tgt;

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
            {formatDT(goal.currentMillimes, { locale, arabicNumerals })} /{' '}
            {formatDT(goal.targetMillimes, { locale, arabicNumerals })}
          </Text>
          {reached ? (
            <View className="mt-3 rounded-full bg-halal/15 px-3 py-1">
              <Text className="text-halal font-bold text-sm">{t('goals.reached')}</Text>
            </View>
          ) : null}
        </Card>

        {!reached ? (
          <Card className="mb-4">
            <Text className="text-slate-800 font-semibold mb-3">{t('goals.contribution')}</Text>
            <Input
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="0"
            />
            <View className="mt-3">
              <Button
                label={t('common.save')}
                loading={submitting}
                onPress={contribute}
                fullWidth
              />
            </View>
          </Card>
        ) : null}

        {/* Contributions list */}
        <Card className="mb-4">
          <Text className="text-slate-800 font-semibold mb-3">{t('goals.contributions')}</Text>
          {contributions.length === 0 ? (
            <Text className="text-slate-500 text-sm">{t('goals.contributionsEmpty')}</Text>
          ) : (
            <View className="gap-2">
              {contributions.map((c) => (
                <Pressable
                  key={c.id}
                  onLongPress={() => confirmDeleteContribution(c)}
                  className="flex-row items-center justify-between px-3 py-2 rounded-xl border border-slate-100 bg-slate-50"
                >
                  <View className="flex-1 me-3">
                    <Text className="text-slate-800 font-semibold">
                      {formatDT(c.amountMillimes, { locale, arabicNumerals })}
                    </Text>
                    <Text className="text-slate-500 text-xs mt-0.5">
                      {t(`goals.sources.${c.source}` as const)} · {formatDate(c.date, locale)}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('goals.deleteContribution')}
                    onPress={() => confirmDeleteContribution(c)}
                    className="w-9 h-9 items-center justify-center rounded-xl bg-red-50 active:bg-red-100"
                  >
                    <Trash2 size={16} color="#DC2626" />
                  </Pressable>
                </Pressable>
              ))}
            </View>
          )}
        </Card>

        <Pressable
          onPress={confirmDeleteGoal}
          disabled={deletingGoal}
          className="rounded-2xl border border-red-200 bg-red-50 active:bg-red-100 px-4 py-3 flex-row items-center justify-center"
        >
          <Trash2 size={16} color="#DC2626" />
          <Text className="text-red-700 font-semibold ms-2">{t('goals.deleteGoal')}</Text>
        </Pressable>

        <Text className="text-xs text-slate-500 px-2 mt-4">{t('goals.note')}</Text>
      </ScrollView>
    </Screen>
  );
}
