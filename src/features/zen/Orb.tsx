import { View } from 'react-native';

import { HERO } from '@/theme';

/** Web and tests: two flat discs that scale together. Native draws a glowing Skia orb (Orb.native.tsx). */
export function Orb({ scale }: { scale: number }) {
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 150, backgroundColor: HERO.sky, opacity: 0.45, transform: [{ scale }] }} />
      <View style={{ position: 'absolute', top: 40, left: 40, right: 40, bottom: 40, borderRadius: 110, backgroundColor: HERO.sky, transform: [{ scale }] }} />
    </View>
  );
}
