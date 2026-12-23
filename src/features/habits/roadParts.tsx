import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import type { Phase } from '@/features/habits/span';
import type { Habit } from '@/features/habits/types';
import { useTheme } from '@/theme';
import { Art, BrandMark, Icon } from '@/ui';
import { useFocused } from '@/ui/focus';
import type { IconName } from '@/ui/icon';

import { FROM_ABOVE, MarkGlyph, RUNNER } from './glyphs';
import type { DoneMark, Traveler } from './look';
import type { Pt } from './road';
import { pictureFor } from './road-art';

/* Moving parts shared by the full road, the side road and the sky bands. */

/** Two rings that swell and fade behind the traveler. Still when motion is reduced. */
export function Glow({ color }: { color: string }) {
  const reduce = useReducedMotion();
  const a = useSharedValue(0);
  const b = useSharedValue(0);
  const on = useFocused();
  useEffect(() => {
    if (reduce || !on) return;
    a.value = withRepeat(withTiming(1, { duration: 1800 }), -1, false);
    b.value = withDelay(900, withRepeat(withTiming(1, { duration: 1800 }), -1, false));
    return () => { cancelAnimation(a); cancelAnimation(b); };
  }, [reduce, on, a, b]);
  const ra = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - a.value), transform: [{ scale: 0.8 + a.value * 1.5 }] }));
  const rb = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - b.value), transform: [{ scale: 0.8 + b.value * 1.5 }] }));
  const ring = { position: 'absolute' as const, left: 4, top: 4, width: 48, height: 48, borderRadius: 24, backgroundColor: color };
  return (
    <>
      <Animated.View style={[ring, reduce ? { opacity: 0.35, transform: [{ scale: 1.3 }] } : ra]} />
      {reduce ? null : <Animated.View style={[ring, rb]} />}
    </>
  );
}

/** The runner or the car, moving in place: the runner bobs and rocks, the car hums. */
export function Mover({ kind, deg }: { kind: Traveler; deg: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  const on = useFocused();
  useEffect(() => {
    if (reduce || !on) return;
    v.value = withRepeat(withSequence(withTiming(1, { duration: kind === 'runner' ? 260 : kind === 'flick' ? 420 : 90 }), withTiming(0, { duration: kind === 'runner' ? 260 : kind === 'flick' ? 420 : 90 })), -1, false);
    return () => cancelAnimation(v);
  }, [reduce, on, kind, v]);
  const run = useAnimatedStyle(() => ({ transform: [{ translateY: -3 * v.value }, { rotate: `${-7 + 14 * v.value}deg` }] }));
  const hum = useAnimatedStyle(() => ({ transform: [{ rotate: `${deg}deg` }, { translateX: (v.value - 0.5) * 1.2 }] }));
  const above = FROM_ABOVE[kind];
  if (kind === 'flick') return <Animated.View style={[{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }, reduce ? undefined : run]}><BrandMark size={50} /></Animated.View>;
  if (above) {
    return <Animated.View style={[{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }, reduce ? { transform: [{ rotate: `${deg}deg` }] } : hum]}><Art xml={above} w={28} h={42} viewBox="0 0 40 60" /></Animated.View>;
  }
  return (
    <View style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.card, borderWidth: 2.5, borderColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={reduce ? undefined : run}><Art xml={RUNNER} w={24} h={28} viewBox="0 0 60 70" /></Animated.View>
      </View>
    </View>
  );
}

/** The button on the road for one stop. It ticks the habit, and pops when it turns done. `big` is the full road: a larger stop that shows the habit's picture until it is done. */
export function StopDot({ h, phase, mark, p, big, onTick }: { h: Habit; phase: Phase; mark: DoneMark; p: Pt; big?: boolean; onTick: () => void }) {
  const { c } = useTheme();
  const done = phase === 'done';
  const now = phase === 'now';
  const reduce = useReducedMotion();
  const pop = useSharedValue(1);
  const burst = useSharedValue(1);
  const [was, setWas] = useState(done);
  useEffect(() => {
    if (done === was) return;
    setWas(done);
    if (done && !reduce) {
      pop.value = withSequence(withTiming(1.4, { duration: 130 }), withSpring(1, { damping: 9 }));
      burst.value = 0;
      burst.value = withTiming(1, { duration: 620 });
    }
  }, [done, was, pop, burst, reduce]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  // A ring that flies out from the stop when it is ticked.
  const ring = useAnimatedStyle(() => ({ opacity: 1 - burst.value, transform: [{ scale: 0.6 + burst.value * 2.2 }] }));
  const size = big ? (now ? 54 : 48) : now ? 36 : 32;
  const hit = big ? 56 : 48;
  const pic = pictureFor(h.name);
  const ink = big ? '#17140f' : c.ink;
  return (
    <Pressable onPress={onTick} hitSlop={4} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={`${done ? 'Untick' : 'Tick'} ${h.name}`}
      style={{ position: 'absolute', left: p.x - hit / 2, top: p.y - hit / 2, width: hit, height: hit, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size + 2, height: size + 2, borderRadius: size / 2 + 1, borderWidth: 3, borderColor: '#ffd447' }, ring]} />
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center',
        borderColor: phase === 'missed' ? (big ? '#6b6358' : c.sub) : ink, borderStyle: phase === 'missed' ? 'dashed' : 'solid',
        backgroundColor: done && mark === 'check' ? '#8fe0b0' : big ? '#fbf8f1' : c.card }, st]}>
        {done ? <MarkGlyph mark={mark} size={big ? 30 : 20} />
          : !big ? null : 'd' in pic ? <Icon d={pic.d} size={25} color="#17140f" sw={2} /> : <Icon name={pic.name as IconName} size={25} color="#17140f" sw={2} />}
      </Animated.View>
    </Pressable>
  );
}
