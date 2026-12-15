import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGrindLook } from '@/features/habits/look';
import { Confetti } from '@/features/today/Confetti';
import { useStat } from '@/lib/stats';
import { now } from '@/lib/time';
import { HERO, ON_HERO } from '@/theme';
import { T } from '@/ui';

import { syncHooks } from './hookActions';
import { playTick } from './sound';

export type Pop = { id: number; n: number };

/** The least time between two checks of what the hooks owe. */
export const SYNC_GAP_MS = 2000;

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
  // Quiet mode keeps the game out of the way. Spark still adds up.
  const quiet = s?.quiet === true;

  useEffect(() => {
    if (day === undefined || n === undefined) return undefined;
    const prev = last.current;
    last.current = { day, n };
    if (reduce || quiet || !prev || prev.day !== day || n <= prev.n) return undefined;
    const pop = { id: (next.current += 1), n: n - prev.n };
    setPops((p) => [...p, pop]);
    const t = setTimeout(() => {
      timers.current.delete(t);
      setPops((p) => p.filter((x) => x.id !== pop.id));
    }, POP_MS + 100);
    timers.current.add(t);
    return undefined;
  }, [day, n, reduce, quiet]);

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

/**
 * What a tick can bring: a confetti burst when it was on time, the worn tick sound, and anything the hooks owe.
 * It reads the same summary as the pop and stays quiet in quiet mode.
 */
export function useSparkFx(): number {
  const s = useStat('spark.summary');
  const sound = useGrindLook((x) => x.sound ?? null);
  const last = useRef<{ day: string; n: number; onTime: number; ticked: number } | null>(null);
  const [burst, setBurst] = useState(0);
  const lastSync = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runSync = () => {
    timer.current = null;
    lastSync.current = now();
    try { syncHooks(); } catch { /* the next change tries again */ }
  };
  const day = s?.today;
  const n = s?.earnedToday;
  const onTime = s?.onTimeToday;
  const ticked = s?.tickedToday;
  const quiet = s?.quiet === true;
  useEffect(() => {
    if (day === undefined || n === undefined || onTime === undefined || ticked === undefined) return;
    const prev = last.current;
    last.current = { day, n, onTime, ticked };
    if (!prev || prev.day !== day) return;
    if (!quiet && ticked > prev.ticked) playTick(sound);
    if (!quiet && onTime > prev.onTime) setBurst((b) => b + 1);
    // Rewards that are due land when a tick changes the data, not only at launch, and at most once every 2 seconds.
    if (ticked !== prev.ticked) {
      const wait = SYNC_GAP_MS - (now() - lastSync.current);
      if (wait <= 0) runSync();
      else if (timer.current === null) timer.current = setTimeout(runSync, wait);
    }
  }, [day, n, onTime, ticked, quiet, sound]);
  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current); }, []);
  return burst;
}

/** Render this once in the layout. It draws the floating "+10" near the bottom of the screen, and the on-time confetti. */
export function SparkPop() {
  const pops = useSparkPop();
  const burst = useSparkFx();
  const style = useGrindLook((x) => x.confetti ?? null);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <>
      <Confetti burstKey={burst} origin={{ x: width / 2, y: height * 0.7 }} style={style} />
      {pops.length === 0 ? null : <PopList pops={pops} bottom={insets.bottom + 120} />}
    </>
  );
}

function PopList({ pops, bottom }: { pops: readonly Pop[]; bottom: number }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, right: 0, bottom, alignItems: 'center' }}>
      {pops.map((p) => <Float key={p.id} n={p.n} />)}
    </View>
  );
}
