import React from 'react';
import { View, Text } from 'react-native';
import { formatDT } from '@/lib/money';
import type { Locale } from '@zubbi/types';

interface Row {
  label: string;
  millimes: number;
}

interface Props {
  rows: Row[];
  locale?: Locale;
}

export function CategoryBars({ rows, locale = 'en' }: Props) {
  const max = Math.max(1, ...rows.map((r) => r.millimes));
  return (
    <View>
      {rows.map((row, i) => {
        const pct = Math.max(4, Math.round((row.millimes / max) * 100));
        return (
          <View key={`${row.label}-${i}`} className="mb-3">
            <View className="flex-row justify-between mb-1">
              <Text className="text-sm text-slate-700">{row.label}</Text>
              <Text className="text-sm font-semibold text-slate-800">
                {formatDT(row.millimes, { locale })}
              </Text>
            </View>
            <View className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <View
                className="h-2 bg-primary-700 rounded-full"
                style={{ width: `${pct}%` }}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}
