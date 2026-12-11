import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

/** Stagger step between siblings, in ms. */
export const ENTER_STEP = 40;

export function enterDelay(index: number): number {
  return Math.max(0, Math.floor(index)) * ENTER_STEP;
}

/**
 * Fade-up entrance. Wrap the blocks of a screen and pass their position as `index`:
 * each one starts 40ms after the one before. Reduce motion shows everything at once.
 */
export function Enter({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    p.value = reduce ? 1 : withDelay(enterDelay(index), withTiming(1, { duration: 360, easing: Easing.out(Easing.cubic) }));
  }, [index, reduce, p]);
  const anim = useAnimatedStyle(() => ({ opacity: p.value, transform: [{ translateY: (1 - p.value) * 14 }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}
