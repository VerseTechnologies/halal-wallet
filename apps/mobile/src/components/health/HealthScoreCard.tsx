import React from 'react';
import { View, Text } from 'react-native';
import type { HealthScore } from '@zubbi/types';
import { Card } from '@/components/ui/Card';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { useTranslation } from 'react-i18next';

interface Props {
  score: HealthScore;
}

const COMPONENT_KEYS = [
  'budget_discipline',
  'halal_compliance',
  'savings_rate',
  'zakat_readiness',
] as const;

function HealthScoreCardImpl({ score }: Props) {
  const { t } = useTranslation();
  const total = score.total;
  // Color gradient bands
  const start = total >= 70 ? '#0F766E' : total >= 40 ? '#D4A017' : '#DC2626';
  const end = total >= 70 ? '#14B8A6' : total >= 40 ? '#F5DF8A' : '#FCA5A5';

  return (
    <Card padded className="mb-4">
      <Text className="text-slate-500 text-xs uppercase tracking-wide mb-1">
        {t('dashboard.healthScore')}
      </Text>
      <View className="items-center mt-2 mb-4">
        <ProgressRing
          value={total}
          size={180}
          strokeWidth={14}
          startColor={start}
          endColor={end}
          label={t('dashboard.healthScore')}
        />
      </View>
      <View className="flex-row flex-wrap -mx-1">
        {COMPONENT_KEYS.map((key) => {
          const comp = score.components.find((c) => c.key === key);
          const value = comp?.value ?? 0;
          return (
            <View key={key} className="w-1/2 px-1 mb-2">
              <View className="bg-slate-50 rounded-2xl px-3 py-2 flex-row justify-between">
                <Text className="text-slate-600 text-xs flex-1 me-2" numberOfLines={2}>
                  {t(`dashboard.components.${key}` as const)}
                </Text>
                <Text className="text-slate-800 font-bold">{Math.round(value)}</Text>
              </View>
            </View>
          );
        })}
      </View>
      {score.tip ? (
        <View className="mt-3 bg-primary-50 border border-primary-100 rounded-2xl px-3 py-2">
          <Text className="text-xs text-primary-700 font-semibold mb-0.5">
            {t('dashboard.tip')}
          </Text>
          <Text className="text-sm text-primary-900">{score.tip}</Text>
        </View>
      ) : null}
    </Card>
  );
}

export const HealthScoreCard = React.memo(HealthScoreCardImpl);
