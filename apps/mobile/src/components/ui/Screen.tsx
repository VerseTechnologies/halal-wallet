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

/**
 * Page wrapper with safe area + optional scroll + keyboard avoidance.
 *
 * Defaults to consuming all four safe-area edges. Tab routes still get the
 * right behavior because the tab navigator subtracts its own height from the
 * usable area, so the bottom edge isn't double-counted.
 *
 * `scrollable` implies `keyboard={true}` — the common case for screens with
 * inputs scattered through a list.
 */
export function Screen({
  children,
  scrollable = false,
  padded = true,
  keyboard,
  edges = ['top', 'left', 'right', 'bottom'],
  className,
  style,
  ...rest
}: Props) {
  const useKeyboard = keyboard ?? scrollable;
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

  if (useKeyboard) {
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
