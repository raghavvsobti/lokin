/**
 * Small motion parts for the Glow area: a staggered rise-in, a spring press and a count-up.
 * All of them hold still when the phone's reduce motion setting is on.
 */
import { now } from '@/lib/time';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { T } from '@/ui';
import { countUp } from './motion';

/** Fades and floats a block up on mount. `i` staggers siblings by 60 ms each. */
export function Rise({ i = 0, children, style }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) v.value = withDelay(Math.min(i, 8) * 60, withSpring(1, { damping: 16, stiffness: 140 }));
  }, [i, reduce, v]);
  const a = useAnimatedStyle(() => ({ opacity: v.value, transform: [{ translateY: (1 - v.value) * 14 }] }));
  return <Animated.View style={[a, style]}>{children}</Animated.View>;
}

/** A Pressable that squishes to 0.94 on press and springs back. Keeps every Pressable prop, so labels and test ids carry over. */
export function Spring({ children, style, ...rest }: Omit<PressableProps, 'style' | 'children'> & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const s = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Pressable
      {...rest}
      onPressIn={(e) => { if (!reduce) s.value = withSpring(0.94, { damping: 14, stiffness: 400 }); rest.onPressIn?.(e); }}
      onPressOut={(e) => { s.value = reduce ? 1 : withSpring(1, { damping: 9, stiffness: 260 }); rest.onPressOut?.(e); }}>
      <Animated.View style={[a, style]}>{children}</Animated.View>
    </Pressable>
  );
}

/** The number to show, easing from the last value to the new one over `ms`. First render shows the value as is. */
export function useCountUp(value: number, ms = 650): number {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    if (reduce || from.current === value) { from.current = value; setShown(value); return undefined; }
    const start = from.current;
    const t0 = now();
    let raf = 0;
    const tick = () => {
      const t = (now() - t0) / ms;
      setShown(countUp(start, value, t));
      if (t < 1) raf = requestAnimationFrame(tick); else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = value; };
  }, [value, ms, reduce]);
  return shown;
}

/** Big number that counts to its new value. `format` turns the in-between number into text. */
export function CountText({ value, format, ...text }: { value: number; format: (n: number) => string } & Omit<React.ComponentProps<typeof T>, 'children'>) {
  return <T {...text}>{format(useCountUp(value))}</T>;
}
