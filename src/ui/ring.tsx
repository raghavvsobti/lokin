import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { HERO, useTheme } from '@/theme';

export type RingProps = { size: number; stroke?: number; done: number; total: number; children?: ReactNode };

/** Web and tests: the same tomato arc as a flat SVG, no spring and no glow. Native draws the sweep with Skia (ring.native.tsx). */
export function DayRing({ size, stroke = 5, done, total, children }: RingProps) {
  const { c } = useTheme();
  const part = total > 0 ? Math.min(1, done / total) : 0;
  const mid = size / 2;
  const r = (size - stroke) / 2;
  const round = 2 * Math.PI * r;
  return (
    <View testID="day-ring" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg pointerEvents="none" width={size} height={size} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Circle cx={mid} cy={mid} r={r} fill="none" stroke={c.fill} strokeWidth={stroke} />
        {part > 0 ? <Circle testID="day-ring-arc" cx={mid} cy={mid} r={r} fill="none" stroke={HERO.pop} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={[round * part, round]} transform={`rotate(-90 ${mid} ${mid})`} /> : null}
      </Svg>
      {children}
    </View>
  );
}
