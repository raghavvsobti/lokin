/**
 * Small motion helpers for the Brain and Stash tabs: a staggered fade-up and a
 * spring press. Plain Animated, native driver, no motion when the phone asks for none.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/** Jest renders the end state at once so tests never wait on a spring. */
const STILL = typeof process !== 'undefined' && !!process.env?.JEST_WORKER_ID;

/** Fades up from 14 px low, `index` steps behind its neighbours. */
export function Rise({ index = 0, step = 55, children, style }: { index?: number; step?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const still = STILL || reduce;
  const t = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) return undefined;
    const run = Animated.spring(t, { toValue: 1, delay: Math.min(index, 12) * step, damping: 14, stiffness: 140, mass: 0.8, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [t, index, step, still]);
  return (
    <Animated.View style={[{ opacity: t, transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }, style]}>
      {children}
    </Animated.View>
  );
}

/** A Pressable that squishes under the finger and springs back. `tilt` leaves it at a jaunty angle. Keeps every a11y prop. */
export function Springy({ children, style, to = 0.96, tilt, fill, ...p }: Omit<PressableProps, 'style' | 'children'> & { children: ReactNode; style?: StyleProp<ViewStyle>; to?: number; tilt?: string; /** Grow to the height of the row it sits in. */ fill?: boolean }) {
  const s = useRef(new Animated.Value(1)).current;
  const go = (v: number) => { if (!STILL) Animated.spring(s, { toValue: v, damping: 12, stiffness: 260, mass: 0.6, useNativeDriver: true }).start(); };
  return (
    <Pressable {...p} style={fill ? { flexGrow: 1 } : undefined} onPressIn={(e) => { go(to); p.onPressIn?.(e); }} onPressOut={(e) => { go(1); p.onPressOut?.(e); }}>
      <Animated.View style={[style, fill ? { flexGrow: 1 } : null, { transform: tilt ? [{ rotate: tilt }, { scale: s }] : [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

