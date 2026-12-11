import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

export type ChunkyArcProps = { size: number; stroke?: number; pct: number; color: string; children?: ReactNode; label?: string };

/** Web and tests: a plain thick ring. Native draws a Skia sweep (ChunkyArc.native.tsx). */
export function ChunkyArc({ size, stroke = 14, pct, color, children, label }: ChunkyArcProps) {
  const { c } = useTheme();
  return (
    <View accessible={!!label} accessibilityLabel={label} accessibilityRole={label ? 'progressbar' : undefined}
      style={{ width: size, height: size, borderRadius: size / 2, borderWidth: stroke, borderColor: pct >= 1 ? color : c.fill, alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </View>
  );
}
