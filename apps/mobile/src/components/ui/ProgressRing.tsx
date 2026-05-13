import React from 'react';
import { View, Text } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

interface Props {
  value: number; // 0..100
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  startColor?: string;
  endColor?: string;
  label?: string;
  caption?: string;
}

/**
 * A circular progress ring backed by react-native-svg.
 * Used for the financial health score and the Zakat haul countdown.
 */
function ProgressRingImpl({
  value,
  size = 200,
  strokeWidth = 16,
  trackColor = '#E2E8F0',
  startColor = '#0F766E',
  endColor = '#14B8A6',
  label,
  caption,
}: Props) {
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dash = (clamped / 100) * circumference;

  return (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="ringGradient" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={startColor} stopOpacity={1} />
            <Stop offset="1" stopColor={endColor} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#ringGradient)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${dash} ${circumference - dash}`}
          strokeDashoffset={circumference / 4}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View className="absolute items-center">
        <Text className="text-4xl font-bold text-slate-800">{Math.round(clamped)}</Text>
        {label ? <Text className="text-xs text-slate-500 mt-1">{label}</Text> : null}
        {caption ? <Text className="text-xs text-slate-400">{caption}</Text> : null}
      </View>
    </View>
  );
}

export const ProgressRing = React.memo(ProgressRingImpl);
