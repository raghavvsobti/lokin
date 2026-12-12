import { View, type StyleProp, type ViewStyle } from 'react-native';

import { HERO } from '@/theme';

/** Web and tests: a still soft halo. Native drifts particles with Skia (Glow.native.tsx). */
export function Glow({ height = 120, style }: { seed?: string; height?: number; lit?: boolean; style?: StyleProp<ViewStyle> }) {
  return <View testID="glow" accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={[{ height, borderRadius: 9999, backgroundColor: HERO.butter, opacity: 0.16 }, style]} />;
}
