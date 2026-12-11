import type { ReactNode } from 'react';
import { View } from 'react-native';

import { HERO, useTheme } from '@/theme';

export type RingProps = { size: number; stroke?: number; done: number; total: number; children?: ReactNode };

/** Web and tests: a plain ring that turns tomato when the day is complete. Native draws the sweep with Skia (ring.native.tsx). */
export function DayRing({ size, stroke = 5, done, total, children }: RingProps) {
  const { c } = useTheme();
  const full = total > 0 && done >= total;
  return (
    <View testID="day-ring" style={{ width: size, height: size, borderRadius: size / 2, borderWidth: stroke, borderColor: full ? HERO.pop : c.fill, alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </View>
  );
}
