import { View } from 'react-native';

import { Flame } from '@/ui';

/** Web and tests: the flame with a soft shadow when lit. Native adds a blurred Skia halo (FlameGlow.native.tsx). */
export function FlameGlow({ size = 24, lit = true }: { size?: number; lit?: boolean }) {
  return (
    <View style={lit ? { shadowColor: '#ff8a1f', shadowOpacity: 0.7, shadowRadius: size / 3, shadowOffset: { width: 0, height: 0 } } : undefined}>
      <Flame size={size} lit={lit} />
    </View>
  );
}
