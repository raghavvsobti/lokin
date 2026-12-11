import { now } from '@/lib/time';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

/** Squad motion: a staggered fade-up, a press spring and a count-up. Swap `Rise` for the shared `Enter` when it lands. */

/** Fades and floats up. `index` staggers a list, capped so row 40 does not wait two seconds. */
export function Rise({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const t = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) t.value = withDelay(Math.min(index, 8) * 55, withSpring(1, { damping: 16, stiffness: 140 }));
  }, [index, reduce, t]);
  const st = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ translateY: (1 - t.value) * 14 }] }));
  return <Animated.View style={[st, style]}>{children}</Animated.View>;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A Pressable that squishes a little under the thumb. Takes the same props and style as Pressable. */
export function Springy({ children, style, ...rest }: Omit<PressableProps, 'style' | 'children'> & { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useSharedValue(1);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <AnimatedPressable {...rest} style={[style, st]}
      onPressIn={(e) => { s.value = withSpring(0.96, { damping: 15, stiffness: 400 }); rest.onPressIn?.(e); }}
      onPressOut={(e) => { s.value = withSpring(1, { damping: 10, stiffness: 300 }); rest.onPressOut?.(e); }}>
      {children}
    </AnimatedPressable>
  );
}

/** The whole number that counts up from 0 to `to` in about 0.7 s. Reduced motion shows `to` at once. */
export function useCountUp(to: number, ms = 700): number {
  const reduce = useReducedMotion();
  const [n, setN] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce || to <= 0) { setN(to); return; }
    const start = now();
    const id = setInterval(() => {
      const k = Math.min(1, (now() - start) / ms);
      setN(Math.round(to * (1 - (1 - k) ** 3)));
      if (k >= 1) clearInterval(id);
    }, 32);
    return () => clearInterval(id);
  }, [to, ms, reduce]);
  return n;
}
