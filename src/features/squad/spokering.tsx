import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';
import { ringColor } from './vibe';

export type SpokeRingProps = { size: number; frac: number; stroke?: number; children?: ReactNode };

/** Web and tests: a plain ring in the color of the gap. Native draws the sweep with Skia (spokering.native.tsx). */
export function SpokeRing({ size, frac, stroke = 3, children }: SpokeRingProps) {
  const { c } = useTheme();
  return (
    <View testID="spoke-ring" style={{ width: size, height: size, borderRadius: size / 2, borderWidth: stroke, borderColor: frac > 0 ? ringColor(frac) : c.fill, alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </View>
  );
}
