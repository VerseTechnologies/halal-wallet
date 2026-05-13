import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ActivityIndicator, ScrollView, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { useLocale } from '@/lib/i18n/LocaleProvider';
import { listBudgets, upsertBudget } from '@/lib/api/budgets';
import { asMillimesNumber, formatDT, parseDtToMillimes } from '@/lib/money';
import type { Budget, Category } from '@zubbi/types';
import { Plus, X } from 'lucide-react-native';
import { cn } from '@/lib/utils';

const CATEGORIES: Category[] = [
  'groceries',
  'restaurants',
  'transport',
  'fuel',
  'utilities',
  'rent',
  'healthcare',
  'entertainment',
  'subscriptions',
  'shopping',
  'travel',
  'other',
];

function currentMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function daysRemaining(): number {
  const d = new Date();
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return Math.max(0, Math.ceil((end.getTime() - d.getTime()) / 86_400_000));
}

export default function BudgetsScreen() {
  const { t } = useTranslation();
  const { locale } = useLocale();
  const toast = useToast();

  const month = useMemo(currentMonth, []);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [newCategory, setNewCategory] = useState<Category>('groceries');
  const [newLimit, setNewLimit] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    try {
      const list = await listBudgets(month);
      setBudgets(list);
    } catch {
      setBudgets([]);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  async function add() {
    if (!newLimit) return;
    setSubmitting(true);
    try {
      await upsertBudget({
        category: newCategory,
        month,
        limitMillimes: parseDtToMillimes(newLimit),
      });
      setNewLimit('');
      setAdding(false);
      await load();
    } catch (err) {
      toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <Screen>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#0F766E" />
        </View>
      </Screen>
    );
  }

  const days = daysRemaining();
  const totalLimit = budgets.reduce((a, b) => a + asMillimesNumber(b.limitMillimes), 0);
  const totalSpent = budgets.reduce((a, b) => a + asMillimesNumber(b.spentMillimes), 0);

  return (
    <Screen padded={false}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 80 }}>
        <View className="pt-3 mb-4">
          <Text className="text-2xl font-bold text-slate-800">{t('budgets.title')}</Text>
          <Text className="text-slate-500 mt-1">{t('budgets.daysLeft', { n: days })}</Text>
        </View>

        <Card className="mb-4">
          <Text className="text-xs uppercase text-slate-500 mb-1">
            {t('dashboard.spendThisMonth')}
          </Text>
          <Text className="text-2xl font-bold text-slate-800">
            {formatDT(totalSpent, { locale })}
            <Text className="text-slate-400 text-base font-normal">
              {'  / '}
              {formatDT(totalLimit, { locale })}
            </Text>
          </Text>
          <View className="mt-2 h-2 bg-slate-100 rounded-full overflow-hidden">
            <View
              className="h-2 bg-primary-700 rounded-full"
              style={{
                width: `${totalLimit > 0 ? Math.min(100, (totalSpent / totalLimit) * 100) : 0}%`,
              }}
            />
          </View>
        </Card>

        {budgets.map((b) => {
          const lim = asMillimesNumber(b.limitMillimes);
          const sp = asMillimesNumber(b.spentMillimes);
          const pct = lim > 0 ? (sp / lim) * 100 : 0;
          const color =
            pct >= 100 ? 'bg-haram' : pct >= 80 ? 'bg-amber-500' : pct >= 50 ? 'bg-amber-400' : 'bg-emerald-500';
          return (
            <Card key={`${b.category}-${b.month}`} className="mb-3">
              <View className="flex-row justify-between mb-1">
                <Text className="text-slate-800 font-semibold">
                  {t(`categories.${b.category}` as const)}
                </Text>
                <Text className="text-slate-500 text-sm">
                  {formatDT(b.spentMillimes, { locale, showCurrency: false })}/
                  {formatDT(b.limitMillimes, { locale })}
                </Text>
              </View>
              <View className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <View
                  className={cn('h-2 rounded-full', color)}
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </View>
            </Card>
          );
        })}

        {adding ? (
          <Card className="mb-3">
            <View className="flex-row justify-between items-center mb-2">
              <Text className="text-slate-800 font-semibold">{t('budgets.addCategory')}</Text>
              <Pressable onPress={() => setAdding(false)}>
                <X size={18} color="#64748B" />
              </Pressable>
            </View>
            <View className="gap-3">
              <Select
                value={newCategory}
                options={CATEGORIES.map((c) => ({
                  value: c,
                  label: t(`categories.${c}` as const),
                }))}
                onChange={(v) => setNewCategory(v as Category)}
              />
              <Input
                label={t('budgets.limit')}
                value={newLimit}
                onChangeText={setNewLimit}
                keyboardType="decimal-pad"
              />
              <Button label={t('common.save')} loading={submitting} onPress={add} fullWidth />
            </View>
          </Card>
        ) : (
          <Pressable onPress={() => setAdding(true)} className="mt-2">
            <Card className="border border-dashed border-slate-300 flex-row items-center justify-center">
              <Plus size={18} color="#0F766E" />
              <Text className="text-primary-700 font-semibold ms-2">
                {t('budgets.addCategory')}
              </Text>
            </Card>
          </Pressable>
        )}
      </ScrollView>
    </Screen>
  );
}
