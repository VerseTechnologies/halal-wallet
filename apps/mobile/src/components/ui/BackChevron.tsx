import React from 'react';
import { I18nManager } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';

interface Props {
  size?: number;
  color?: string;
}

/**
 * "Back" chevron that mirrors itself when the layout is RTL.
 * Lucide's icons don't auto-mirror, so we swap which icon component renders.
 */
export function BackChevron({ size = 24, color = '#334155' }: Props) {
  return I18nManager.isRTL ? (
    <ChevronRight size={size} color={color} />
  ) : (
    <ChevronLeft size={size} color={color} />
  );
}

/**
 * Row-affordance "forward" chevron — inverse of {@link BackChevron}.
 */
export function ForwardChevron({ size = 24, color = '#94A3B8' }: Props) {
  return I18nManager.isRTL ? (
    <ChevronLeft size={size} color={color} />
  ) : (
    <ChevronRight size={size} color={color} />
  );
}
