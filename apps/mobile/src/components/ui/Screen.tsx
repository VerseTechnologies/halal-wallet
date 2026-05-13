import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View, ViewProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cn } from '@/lib/utils';

interface Props extends ViewProps {
  scrollable?: boolean;
  padded?: boolean;
  keyboard?: boolean;
  edges?: ('top' | 'right' | 'bottom' | 'left')[];
}

/** Page wrapper with safe area + optional scroll + keyboard avoidance. */
export function Screen({
  children,
  scrollable = false,
  padded = true,
  keyboard = false,
  edges = ['top', 'left', 'right'],
  className,
  style,
  ...rest
}: Props) {
  const inner = padded ? <View className="px-5 pb-8">{children}</View> : children;

  let body: React.ReactNode = inner;
  if (scrollable) {
    body = (
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 80 }}
      >
        {inner}
      </ScrollView>
    );
  }

  if (keyboard) {
    body = (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        {body}
      </KeyboardAvoidingView>
    );
  }

  return (
    <SafeAreaView edges={edges} className={cn('flex-1 bg-bg', className)} style={style} {...rest}>
      {body}
    </SafeAreaView>
  );
}
