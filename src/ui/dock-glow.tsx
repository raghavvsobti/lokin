import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { HERO } from '@/theme';

/** Geometry shared by the web and native dock highlight. */
export type GlowProps = {
  /** Leading and trailing edge of the highlight, in tab units. They spring at different speeds, so the pill stretches as it travels. */
  lead: SharedValue<number>;
  tail: SharedValue<number>;
  /** Width of one tab cell, the bar's inner padding and its height. */
  cell: number;
  pad: number;
  height: number;
};

/** Web and test highlight: a tomato pill that stretches between its two edges. Native draws it with Skia (dock-glow.native.tsx). */
export function DockGlow({ lead, tail, cell, pad }: GlowProps) {
  const style = useAnimatedStyle(() => {
    const a = Math.min(lead.value, tail.value);
    const b = Math.max(lead.value, tail.value);
    return { width: cell + (b - a) * cell, transform: [{ translateX: pad + a * cell }] };
  });
  return (
    <Animated.View testID="dock-pill" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none"
      style={[{ position: 'absolute', top: pad, bottom: pad, left: 0, borderRadius: 28, backgroundColor: HERO.pop, opacity: cell ? 1 : 0 }, style]} />
  );
}
