import React from 'react';
import { Text, View } from 'react-native';
import { cn } from '@/lib/utils';
import type { HalalStatus } from '@zubbi/types';

const variants: Record<HalalStatus, { bg: string; fg: string; label: string }> = {
  halal: { bg: 'bg-emerald-100', fg: 'text-emerald-700', label: 'Halal' },
  haram: { bg: 'bg-red-100', fg: 'text-red-700', label: 'Haram' },
  doubtful: { bg: 'bg-amber-100', fg: 'text-amber-700', label: 'Doubtful' },
};

interface Props {
  status: HalalStatus;
  label?: string;
  size?: 'sm' | 'md';
}

export function HalalBadge({ status, label, size = 'sm' }: Props) {
  const v = variants[status];
  return (
    <View
      className={cn(
        'rounded-full',
        v.bg,
        size === 'sm' ? 'px-2 py-0.5' : 'px-3 py-1',
      )}
    >
      <Text className={cn('font-semibold', v.fg, size === 'sm' ? 'text-xs' : 'text-sm')}>
        {label ?? v.label}
      </Text>
    </View>
  );
}
