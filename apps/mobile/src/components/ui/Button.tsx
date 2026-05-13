import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'gold' | 'danger';
type Size = 'sm' | 'md' | 'lg';

interface Props {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  fullWidth?: boolean;
  testID?: string;
}

const variantClasses: Record<Variant, { bg: string; text: string; ring: string }> = {
  primary: { bg: 'bg-primary-700', text: 'text-white', ring: 'active:bg-primary-800' },
  secondary: { bg: 'bg-primary-50 border border-primary-200', text: 'text-primary-700', ring: 'active:bg-primary-100' },
  ghost: { bg: 'bg-transparent', text: 'text-primary-700', ring: 'active:bg-primary-50' },
  gold: { bg: 'bg-accent', text: 'text-white', ring: 'active:bg-accent-600' },
  danger: { bg: 'bg-haram', text: 'text-white', ring: 'active:opacity-90' },
};

const sizeClasses: Record<Size, { py: string; px: string; text: string }> = {
  sm: { py: 'py-2', px: 'px-3', text: 'text-sm' },
  md: { py: 'py-3', px: 'px-5', text: 'text-base' },
  lg: { py: 'py-4', px: 'px-6', text: 'text-lg' },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading,
  disabled,
  icon,
  fullWidth,
  testID,
}: Props) {
  const v = variantClasses[variant];
  const s = sizeClasses[size];
  const isDisabled = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      testID={testID}
      className={cn(
        'rounded-2xl flex-row items-center justify-center',
        v.bg,
        v.ring,
        s.py,
        s.px,
        fullWidth ? 'w-full' : '',
        isDisabled ? 'opacity-50' : '',
      )}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'secondary' || variant === 'ghost' ? '#0F766E' : '#FFFFFF'} />
      ) : (
        <View className="flex-row items-center gap-2">
          {icon}
          <Text className={cn('font-semibold', v.text, s.text)}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}
