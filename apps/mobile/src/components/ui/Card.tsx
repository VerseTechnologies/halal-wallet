import React from 'react';
import { View, ViewProps } from 'react-native';
import { cn } from '@/lib/utils';

interface Props extends ViewProps {
  className?: string;
  padded?: boolean;
}

export function Card({ children, className, padded = true, style, ...rest }: Props) {
  return (
    <View
      {...rest}
      style={[
        {
          shadowColor: '#0F172A',
          shadowOpacity: 0.05,
          shadowOffset: { width: 0, height: 2 },
          shadowRadius: 8,
          elevation: 2,
        },
        style,
      ]}
      className={cn('bg-white rounded-2xl', padded ? 'p-4' : '', className)}
    >
      {children}
    </View>
  );
}
