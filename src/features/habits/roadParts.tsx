import { createContext, useContext, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming, type CSSAnimationKeyframes, type SharedValue } from 'react-native-reanimated';

import type { Phase } from '@/features/habits/span';
import type { Habit } from '@/features/habits/types';
import { useTheme } from '@/theme';
import { Art, BrandMark, Icon } from '@/ui';
import { useFocused } from '@/ui/focus';
import type { IconName } from '@/ui/icon';

import { CLOTH, FROM_ABOVE, MarkGlyph, POLE, RUNNER } from './glyphs';
import type { DoneMark, Traveler } from './look';
import type { Pt } from './road';
import { pictureFor } from './road-art';

/* Moving parts shared by the full road, the side road and the sky bands. */

/* Loops are plain keyframes: the phone runs them on its own, with no React and no redraw. They rest while the screen is hidden or motion is reduced. */
const SWELL = { from: { opacity: 0.6, transform: [{ scale: 0.8 }] }, to: { opacity: 0, transform: [{ scale: 2.2 }] } };
const RUN = { from: { transform: [{ translateY: 0 }, { rotate: '-7deg' }] }, to: { transform: [{ translateY: -3 }, { rotate: '7deg' }] } };
/* A slow sway. A fast engine shake looks the same at this size and cost more than everything else on the page together. */
const SWAY = { from: { transform: [{ translateX: -0.7 }, { rotate: '-1.5deg' }] }, to: { transform: [{ translateX: 0.7 }, { rotate: '1.5deg' }] } };
const WAVE = { from: { transform: [{ skewY: '-5deg' }, { scaleX: 1 }] }, to: { transform: [{ skewY: '7deg' }, { scaleX: 0.9 }] } };
const loop = (animationName: CSSAnimationKeyframes, seconds: number, swing = true, delay = 0) => ({ animationName, animationDuration: `${seconds}s` as const, animationDelay: `${delay}s` as const, animationIterationCount: 'infinite' as const, animationDirection: swing ? 'alternate' as const : 'normal' as const, animationTimingFunction: swing ? 'ease-in-out' as const : 'ease-out' as const });

/** A quick bounce with a firm end. A spring set by stiffness goes on trembling for seconds, too small to see, and keeps the phone awake. */
export const POP = { duration: 420, dampingRatio: 0.5 } as const;

/** False while the road is off the screen, so nothing moves where nobody looks. */
export const LiveCtx = createContext(true);

/** True when loops may run: this part is on screen, its page is in front, and motion is not reduced. */
export function useLive(): boolean {
  const reduce = useReducedMotion();
  const focused = useFocused();
  return useContext(LiveCtx) && focused && !reduce;
}

/** Two rings that swell and fade behind the traveler. Still when motion is reduced. */
export function Glow({ color }: { color: string }) {
  const on = useLive();
  const ring = { position: 'absolute' as const, left: 4, top: 4, width: 48, height: 48, borderRadius: 24, backgroundColor: color };
  return (
    <>
      <Animated.View style={[ring, on ? loop(SWELL, 1.8, false) : { opacity: 0.35, transform: [{ scale: 1.3 }] }]} />
      {on ? <Animated.View style={[ring, loop(SWELL, 1.8, false, -0.9)]} /> : null}
    </>
  );
}

const BEAM = '<defs><linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0" stop-opacity="0.75"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></linearGradient></defs><path d="M13 0h5l5 46H4zM22 0h5l9 46H17z" fill="url(#beam)"/>';

/** The traveler, moving in place: the runner and Flick bob and rock, anything on wheels sways. `lights` turns the headlights on. */
export function Mover({ kind, deg, lights }: { kind: Traveler; deg: number; lights?: boolean }) {
  const { c } = useTheme();
  const on = useLive();
  const above = FROM_ABOVE[kind];
  const box = { width: 56, height: 56, alignItems: 'center' as const, justifyContent: 'center' as const };
  if (kind === 'flick') return <Animated.View style={[box, on ? loop(RUN, 0.42) : null]}><BrandMark size={50} /></Animated.View>;
  if (above) {
    return (
      <View style={[box, { transform: [{ rotate: `${deg}deg` }] }]}>
        {lights && kind !== 'rocket' ? <View testID="headlights" style={{ position: 'absolute', left: 8, top: 44 }}><Art xml={BEAM} w={40} h={46} viewBox="0 0 40 46" /></View> : null}
        <Animated.View style={on ? loop(SWAY, 1.1) : null}><Art xml={above} w={28} h={42} viewBox="0 0 40 60" /></Animated.View>
      </View>
    );
  }
  return (
    <View style={box}>
      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.card, borderWidth: 2.5, borderColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={on ? loop(RUN, 0.26) : null}><Art xml={RUNNER} w={24} h={28} viewBox="0 0 60 70" /></Animated.View>
      </View>
    </View>
  );
}

/** The flag at the end of the road. The cloth waves, the pole stands. */
export function FinishFlag() {
  const on = useLive();
  return (
    <View style={{ width: 34, height: 40 }}>
      <Art xml={POLE} w={34} h={40} viewBox="0 0 34 40" />
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, transformOrigin: '8px 12px' }, on ? loop(WAVE, 0.75) : null]}><Art xml={CLOTH} w={34} h={40} viewBox="0 0 34 40" /></Animated.View>
    </View>
  );
}

/** Eight sparks, each on its own line out of the stop. */
const SPARKS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2 + 0.3;
  const far = i % 2 ? 44 : 56;
  const go = (k: number, scale: number) => [{ translateX: Math.cos(a) * far * k }, { translateY: Math.sin(a) * far * k }, { scale }];
  return { color: ['#ffd447', '#ff5c39', '#fbf8f1', '#ff9ec4'][i % 4]!, name: { '0%': { opacity: 1, transform: go(0.35, 1) }, '70%': { opacity: 1, transform: go(0.95, 0.9) }, '100%': { opacity: 0, transform: go(1, 0.3) } } };
});

function Sparks({ size }: { size: number }) {
  return SPARKS.map((s, i) => (
    <Animated.View key={i} pointerEvents="none" style={{ position: 'absolute', left: '50%', top: '50%', width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, borderRadius: size / 2, backgroundColor: s.color, opacity: 0,
      animationName: s.name, animationDuration: `${0.52 + (i % 3) * 0.06}s`, animationTimingFunction: 'ease-out' }} />
  ));
}

/** The button on the road for one stop. It ticks the habit, and pops when it turns done. `big` is the full road: a larger stop that shows the habit's picture until it is done. */
export function StopDot({ h, phase, mark, p, big, front, onTick }: { h: Habit; phase: Phase; mark: DoneMark; p: Pt; big?: boolean; /** How far down the road the screen has shown. The stop pops in when it gets here. */ front?: SharedValue<number>; onTick: () => void }) {
  const { c } = useTheme();
  const done = phase === 'done';
  const now = phase === 'now';
  const reduce = useReducedMotion();
  const pop = useSharedValue(front && !reduce ? 0.72 : 1);
  const [fired, setFired] = useState(0);
  const y = p.y;
  useAnimatedReaction(() => !front || front.value > y, (now_, was_) => { if (now_ && !was_ && pop.value < 1) pop.value = withSpring(1, POP); }, [front, y]);
  const burst = useSharedValue(1);
  const [was, setWas] = useState(done);
  useEffect(() => {
    if (done === was) return;
    setWas(done);
    if (done && !reduce) {
      setFired((n) => n + 1);
      pop.value = withSequence(withTiming(1.4, { duration: 130 }), withSpring(1, POP));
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
      style={({ pressed }) => ({ position: 'absolute', left: p.x - hit / 2, top: p.y - hit / 2, width: hit, height: hit, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }] })}>
      {fired ? <Sparks key={fired} size={big ? 9 : 6} /> : null}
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
