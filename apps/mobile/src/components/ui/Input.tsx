import React, { forwardRef } from 'react';
import { I18nManager, Text, TextInput, TextInputProps, View } from 'react-native';
import { cn } from '@/lib/utils';

interface Props extends TextInputProps {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<TextInput, Props>(function Input(
  { label, error, hint, className, textAlign, ...rest },
  ref,
) {
  const align: 'left' | 'right' | 'center' | undefined =
    textAlign ?? (I18nManager.isRTL ? 'right' : 'left');
  return (
    <View className="w-full">
      {label ? (
        <Text className="text-slate-700 mb-1.5 text-sm font-medium">{label}</Text>
      ) : null}
      <TextInput
        ref={ref}
        placeholderTextColor="#94A3B8"
        textAlign={align}
        {...rest}
        className={cn(
          'bg-white border rounded-2xl px-4 py-3 text-base text-slate-800',
          error ? 'border-haram' : 'border-slate-200',
          className,
        )}
      />
      {error ? (
        <Text className="text-haram text-xs mt-1">{error}</Text>
      ) : hint ? (
        <Text className="text-slate-500 text-xs mt-1">{hint}</Text>
      ) : null}
    </View>
  );
});
