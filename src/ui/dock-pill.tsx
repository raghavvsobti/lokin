import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import type { GlowProps } from './dock-glow';
import { HERO } from '@/theme';

/** A plain tomato pill that stretches between its two edges. It is a view, so it is always there. */
export function Pill({ lead, tail, cell, pad, testID }: GlowProps & { testID?: string }) {
  const style = useAnimatedStyle(() => {
    const a = Math.min(lead.value, tail.value);
    const b = Math.max(lead.value, tail.value);
    return { width: cell + (b - a) * cell, transform: [{ translateX: pad + a * cell }] };
  });
  return (
    <Animated.View testID={testID} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none"
      style={[{ position: 'absolute', top: pad, bottom: pad, left: 0, borderRadius: 28, backgroundColor: HERO.pop, opacity: cell ? 1 : 0 }, style]} />
  );
}
