import React from 'react';
import { Pressable, Text } from 'react-native';
import { cn } from '@/lib/utils';

interface Props {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  size?: 'sm' | 'md';
}

export function Chip({ label, selected, onPress, size = 'md' }: Props) {
  return (
    <Pressable
      onPress={onPress}
      className={cn(
        'rounded-full border',
        selected ? 'bg-primary-700 border-primary-700' : 'bg-white border-slate-200',
        size === 'sm' ? 'px-3 py-1.5' : 'px-4 py-2.5',
      )}
    >
      <Text
        className={cn(
          'font-medium',
          selected ? 'text-white' : 'text-slate-700',
          size === 'sm' ? 'text-xs' : 'text-sm',
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}
