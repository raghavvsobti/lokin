import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';

import { useTheme } from '@/theme';

export type SkeletonProps = { w?: number | `${number}%`; h?: number; radius?: number; style?: StyleProp<ViewStyle> };

/** Web and tests: a still block in the fill colour. Android sweeps a light band across it with Skia (skeleton.native.tsx). */
export function Skeleton({ w = '100%', h = 16, radius = 8, style }: SkeletonProps) {
  const { c } = useTheme();
  return <View testID="skeleton" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[{ width: w, height: h, borderRadius: radius, backgroundColor: c.fill }, style]} />;
}
