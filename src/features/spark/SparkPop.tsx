import { useEffect, useRef, useState } from 'react';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStat } from '@/lib/stats';
import { HERO, ON_HERO } from '@/theme';
import { T } from '@/ui';

export type Pop = { id: number; n: number };

/** How long a "+10" floats before it is gone. */
export const POP_MS = 1100;

/**
 * The "+10" that floats up when today's Spark goes up while the app is open. The first reading
 * and a new day set the mark without a pop. Nothing at all when the phone asks for less motion.
 */
export function useSparkPop(): readonly Pop[] {
  const s = useStat('spark.summary');
  const reduce = useReducedMotion();
  const last = useRef<{ day: string; n: number } | null>(null);
  const next = useRef(0);
  const [pops, setPops] = useState<readonly Pop[]>([]);
  // Every pop's removal timer lives here until the pop is gone or the screen is. A newer pop must not cancel an older one's timer.
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const day = s?.today;
  const n = s?.earnedToday;

  useEffect(() => {
    if (day === undefined || n === undefined) return undefined;
    const prev = last.current;
    last.current = { day, n };
    if (reduce || !prev || prev.day !== day || n <= prev.n) return undefined;
    const pop = { id: (next.current += 1), n: n - prev.n };
    setPops((p) => [...p, pop]);
    const t = setTimeout(() => {
      timers.current.delete(t);
      setPops((p) => p.filter((x) => x.id !== pop.id));
    }, POP_MS + 100);
    timers.current.add(t);
    return undefined;
  }, [day, n, reduce]);

  useEffect(() => {
    const all = timers.current;
    return () => {
      all.forEach(clearTimeout);
      all.clear();
    };
  }, []);

  return pops;
}

function Float({ n }: { n: number }) {
  const y = useSharedValue(0);
  const fade = useSharedValue(1);
  useEffect(() => {
    y.value = withTiming(-72, { duration: POP_MS, easing: Easing.out(Easing.quad) });
    fade.value = withTiming(0, { duration: POP_MS, easing: Easing.in(Easing.quad) });
  }, [y, fade]);
  const style = useAnimatedStyle(() => ({ opacity: fade.value, transform: [{ translateY: y.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', paddingHorizontal: 14, minHeight: 36, borderRadius: 18, backgroundColor: HERO.butter, borderWidth: 2, borderColor: ON_HERO, alignItems: 'center', justifyContent: 'center' }, style]}>
      <T size={17} lh={22} w={800} color={ON_HERO}>{`+${n}`}</T>
    </Animated.View>
  );
}

/** Render this once in the layout. It draws the floating "+10" near the bottom of the screen. */
export function SparkPop() {
  const pops = useSparkPop();
  const insets = useSafeAreaInsets();
  if (pops.length === 0) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 120, alignItems: 'center' }}>
      {pops.map((p) => <Float key={p.id} n={p.n} />)}
    </View>
  );
}
