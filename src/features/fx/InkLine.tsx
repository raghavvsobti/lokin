import { View } from 'react-native';

import { HERO } from '@/theme';

/** Web and tests: a plain underline. Native draws it stroke by stroke with Skia (InkLine.native.tsx). */
export function InkLine({ width = 120 }: { width?: number; play?: number }) {
  return <View testID="ink-line" accessible={false} importantForAccessibility="no-hide-descendants" style={{ width, height: 3, borderRadius: 2, backgroundColor: HERO.pop }} />;
}
