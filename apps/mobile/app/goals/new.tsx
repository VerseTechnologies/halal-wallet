import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { BackChevron } from '@/components/ui/BackChevron';
import { useToast } from '@/components/ui/Toast';
import { createGoal } from '@/lib/api/goals';
import { parseDtToMillimes } from '@/lib/money';
import { Pressable } from 'react-native';

const TEMPLATES = ['custom', 'apartment', 'wedding', 'hajj_umrah', 'emergency', 'education'] as const;
type Template = (typeof TEMPLATES)[number];

export default function NewGoalScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const toast = useToast();

  const [name, setName] = useState('');
  const [template, setTemplate] = useState<Template>('custom');
  const [target, setTarget] = useState('');
  const [monthly, setMonthly] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function save() {
    if (!name || !target) {
      toast.show('warning', t('common.error'));
      return;
    }
    const targetMillimes = parseDtToMillimes(target);
    if (targetMillimes <= 0) {
      toast.show('warning', t('common.error'));
      return;
    }
    const monthlyMillimes = parseDtToMillimes(monthly);
    setSubmitting(true);
    try {
      const goal = await createGoal({
        name,
        template,
        targetMillimes,
        monthlyContributionMillimes: monthlyMillimes,
      });
      toast.show('success', t('common.success'));
      router.replace({ pathname: '/goals/[id]', params: { id: goal.id } });
    } catch (err) {
      toast.show('error', err instanceof Error ? err.message : t('common.errorTitle'));
    } finally {
      setSubmitting(false);
    }
  }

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
          <Text className="text-xl font-bold text-slate-800 ms-3">{t('goals.new')}</Text>
        </View>

        <Card className="mb-4 gap-4">
          <Input
            label={t('goals.nameLabel')}
            value={name}
            onChangeText={setName}
            placeholder={t('goals.namePlaceholder')}
          />
          <Select
            label={t('goals.template' as const)}
            value={template}
            options={TEMPLATES.map((tpl) => ({
              value: tpl,
              label: t(`goals.templates.${tpl}` as const),
            }))}
            onChange={(v) => setTemplate(v as Template)}
          />
          <Input
            label={t('goals.targetAmount')}
            value={target}
            onChangeText={setTarget}
            keyboardType="decimal-pad"
            placeholder="0"
          />
          <Input
            label={t('goals.monthlyContribution')}
            value={monthly}
            onChangeText={setMonthly}
            keyboardType="decimal-pad"
            placeholder="0"
          />
          <Button label={t('common.save')} loading={submitting} onPress={save} fullWidth size="lg" />
        </Card>

        <Text className="text-xs text-slate-500 px-2">{t('goals.note')}</Text>
      </ScrollView>
    </Screen>
  );
}
