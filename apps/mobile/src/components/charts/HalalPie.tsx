import React, { useMemo } from 'react';
import { View, Text } from 'react-native';
import Svg, { Path, G } from 'react-native-svg';

interface Slice {
  key: 'halal' | 'doubtful' | 'haram';
  value: number;
  label: string;
}

interface Props {
  data: Slice[];
  size?: number;
}

const COLORS: Record<Slice['key'], string> = {
  halal: '#16A34A',
  doubtful: '#D97706',
  haram: '#DC2626',
};

function polar(cx: number, cy: number, r: number, angle: number) {
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

function arc(cx: number, cy: number, r: number, start: number, end: number, inner: number) {
  const startOuter = polar(cx, cy, r, start);
  const endOuter = polar(cx, cy, r, end);
  const startInner = polar(cx, cy, inner, end);
  const endInner = polar(cx, cy, inner, start);
  const large = end - start > Math.PI ? 1 : 0;
  return [
    `M ${startOuter.x} ${startOuter.y}`,
    `A ${r} ${r} 0 ${large} 1 ${endOuter.x} ${endOuter.y}`,
    `L ${startInner.x} ${startInner.y}`,
    `A ${inner} ${inner} 0 ${large} 0 ${endInner.x} ${endInner.y}`,
    'Z',
  ].join(' ');
}

function HalalPieImpl({ data, size = 180 }: Props) {
  const total = data.reduce((a, b) => a + b.value, 0) || 1;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 4;
  const inner = r * 0.65;

  const arcs = useMemo(() => {
    let cursor = -Math.PI / 2;
    return data.map((slice) => {
      const angle = (slice.value / total) * Math.PI * 2;
      const start = cursor;
      const end = cursor + angle;
      cursor = end;
      return { slice, start, end };
    });
  }, [data, total]);

  return (
    <View className="flex-row items-center">
      <Svg width={size} height={size}>
        <G>
          {arcs.map(({ slice, start, end }) => (
            <Path key={slice.key} d={arc(cx, cy, r, start, end, inner)} fill={COLORS[slice.key]} />
          ))}
        </G>
      </Svg>
      <View className="ms-4 flex-1">
        {data.map((slice) => {
          const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
          return (
            <View key={slice.key} className="flex-row items-center mb-2">
              <View style={{ width: 10, height: 10, backgroundColor: COLORS[slice.key], borderRadius: 5 }} />
              <Text className="ms-2 text-slate-700 text-sm flex-1">{slice.label}</Text>
              <Text className="text-slate-800 text-sm font-semibold">{pct}%</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export const HalalPie = React.memo(HalalPieImpl);
