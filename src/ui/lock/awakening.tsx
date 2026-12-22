import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Icon } from '../icon';
import { T } from '../text';
import { CROWN, HEART, Lotus, Mandala, SAGE, SAGE_ELBOW, SAGE_TOUCH, SAGE_TURN, Sage, SageArm } from './sage';
import { Tree } from './tree';
import { bio as bioName } from '@/lib/bio';
import { formatDay, formatTime } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { dayKey, minOf, useNow } from '@/lib/time';

const CREAM = '#fbf8f1';
const SOFT = 'rgba(251,248,241,0.74)';
const GOLD = '#ffcf6b';
const INK = '#17140f';
const FILL = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
const SHADE = { textShadowColor: 'rgba(10,6,30,0.6)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 } as const;

type Props = {
  name: string;
  bio: boolean;
  asking: boolean;
  onBio: () => void;
  onPin: () => void;
  extra?: ReactNode;
  opening?: boolean;
  onOpened?: () => void;
};

const LINES = [
  'Breathe in. Breathe out. Then begin.',
  'Stillness first. Everything else after.',
  'This moment is enough.',
  'Let the mind settle like water.',
  'Nothing to chase. Nowhere to be.',
  'Sit. Breathe. Arrive.',
  'Peace is already here.',
];
const greet = (h: number) => (h < 5 ? 'Up late' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 22 ? 'Evening' : 'Up late');

/** The awakening, then the fade into the app. A tap skips both. */
const STORY_MS = 3900;
const FADE_MS = 500;
export const AWAKEN_MS = STORY_MS + FADE_MS;
const SKIP_MS = 180;
// The beats of the story, as shares of STORY_MS.
const BEAT = {
  star: [0, 0.1], heart: [0.05, 0.2], gold: [0.13, 0.43], ring2: [0.22, 0.42], ring3: [0.32, 0.52], ring4: [0.42, 0.64],
  reach: [0.43, 0.54], wave: [0.54, 0.86], lotus: [0.46, 0.7], tree: [0.5, 0.84], dawn: [0.5, 0.94], petals: [0.56, 1], aura: [0.36, 0.9], swell: [0.87, 1],
} as const;

const rnd = (i: number, n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
const STARS = Array.from({ length: 44 }, (_, i) => ({ x: rnd(i, 1), y: rnd(i, 2) * 0.56, s: 1 + rnd(i, 3) * 2.1, p: rnd(i, 4) * 6.28 }));
const MOTES = Array.from({ length: 14 }, (_, i) => ({ x: 0.06 + ((i * 0.618) % 1) * 0.88, s: 2 + (i % 3), ms: 7000 + (i % 5) * 1300, p: (i * 0.37) % 1 }));
const PETALS = Array.from({ length: 24 }, (_, i) => ({ x: rnd(i, 1), sway: 14 + rnd(i, 2) * 26, at: rnd(i, 3) * 0.55, spin: (rnd(i, 4) - 0.5) * 900, s: 7 + rnd(i, 5) * 6, pink: i % 4 !== 0 }));
const RAYS = 24;

/** 0 before `a`, 1 after `b`, a straight line between. */
function seg(w: number, a: number, b: number): number {
  'worklet';
  return Math.max(0, Math.min(1, (w - a) / (b - a)));
}
/** The same, eased in and out. */
function ease(w: number, a: number, b: number): number {
  'worklet';
  const t = seg(w, a, b);
  return t * t * (3 - 2 * t);
}
/** A breath as a wave: 0 at rest, 1 at the top of the inhale. */
function swell(b: number): number {
  'worklet';
  return 0.5 - 0.5 * Math.cos(b * Math.PI * 2);
}

/**
 * The App lock cover, the first one grown up: a figure in meditation on a lotus under the bodhi
 * tree at night, a mandala turning slowly behind the head, the whole scene breathing. The eyes
 * never open. Unlocking plays the night of the awakening: the morning star comes out, a light
 * starts at the heart and turns the whole body to gold, the mandala unfolds ring after ring, the
 * right hand goes down and touches the earth, light rolls out over the ground, the lotus opens, the
 * tree catches light leaf by leaf, petals fall, the night turns to dawn, and the light grows into
 * the app. A tap anywhere skips it. Fixed colours, the same in every theme.
 */
export function AwakeningLock({ name, bio, asking, onBio, onPin, extra, opening = false, onOpened }: Props) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const reduce = useReducedMotion();
  const breath = useSharedValue(0);
  const clock = useSharedValue(0);
  const wake = useSharedValue(0);
  const fade = useSharedValue(1);
  const ring = useSharedValue(0);
  const ended = useRef(false);
  const beats = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (reduce) return;
    // About five breaths a minute: in for 5.5 s, out for 5.5 s. One linear clock drives the rest.
    breath.value = withRepeat(withTiming(1, { duration: 11000, easing: Easing.linear }), -1);
    clock.value = withRepeat(withTiming(1, { duration: 120000, easing: Easing.linear }), -1);
    ring.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1, false);
  }, [reduce, breath, clock, ring]);

  const finish = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    beats.current.forEach(clearTimeout);
    onOpened?.();
  }, [onOpened]);

  useEffect(() => {
    if (!opening) return;
    ended.current = false;
    haptic.tap();
    if (reduce) { finish(); return; }
    wake.value = withTiming(1, { duration: STORY_MS, easing: Easing.linear });
    fade.value = withDelay(STORY_MS, withTiming(0, { duration: FADE_MS, easing: Easing.out(Easing.quad) }, (fin) => { if (fin) runOnJS(finish)(); }));
    // The hand meets the ground, then the light arrives: two beats the fingers can feel.
    beats.current = [setTimeout(() => haptic.success(), STORY_MS * BEAT.wave[0]), setTimeout(() => haptic.tap(), STORY_MS * BEAT.swell[0])];
    return () => beats.current.forEach(clearTimeout);
  }, [opening, reduce, wake, fade, finish]);

  /** A tap during the story: the light lets go at once. */
  const skip = () => {
    if (!opening || ended.current) return;
    cancelAnimation(fade);
    fade.value = withTiming(0, { duration: SKIP_MS }, (fin) => { if (fin) runOnJS(finish)(); });
  };

  const at = useNow();
  const min = minOf(at);
  const day = dayKey(at);

  // The figure sits between the clock and the buttons, as large as that space allows.
  const ratio = SAGE.h / SAGE.w;
  const areaTop = insets.top + 132;
  const areaBot = H - insets.bottom - (bio ? 318 : 236);
  const size = Math.max(150, Math.min(W * 0.76, 340, (areaBot - areaTop) / ratio));
  const k = size / SAGE.w;
  const tall = size * ratio;
  const left = (W - size) / 2;
  const top = areaTop + Math.max(0, (areaBot - areaTop - tall) / 2);
  const cx = W / 2;
  const headY = top + CROWN.y * k;
  const groundY = top + 426 * k;
  const touchX = left + SAGE_TOUCH.x * k;
  const touchY = top + SAGE_TOUCH.y * k + 6;
  const reach = Math.hypot(Math.max(cx, W - cx), Math.max(headY, H - headY));
  const R = [size * 0.5, size * 0.74, size * 1.06, size * 1.5] as const;
  const goldR = Math.hypot(HEART.x, HEART.y + 20) * k + 8;
  const hx = HEART.x * k;
  const hy = HEART.y * k;

  const root = useAnimatedStyle(() => ({ opacity: fade.value }));
  const body = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.014 * swell(breath.value) }] }));
  const dawn = useAnimatedStyle(() => ({ opacity: ease(wake.value, BEAT.dawn[0], BEAT.dawn[1]) }));
  const star = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.star[0], BEAT.star[1]); return { opacity: t, transform: [{ scale: 0.3 + 0.7 * t + 0.12 * Math.sin(clock.value * 2600) * t }, { rotate: `${clock.value * 2000}deg` }] }; });
  const haloA = useAnimatedStyle(() => ({ opacity: 0.6 + 0.25 * swell(breath.value) + 0.15 * ease(wake.value, BEAT.heart[0], BEAT.gold[1]), transform: [{ scale: 0.92 + 0.12 * swell(breath.value) + 0.5 * ease(wake.value, BEAT.heart[0], BEAT.aura[1]) }] }));
  const ring0 = useAnimatedStyle(() => ({ opacity: 0.5 + 0.2 * swell(breath.value) + 0.3 * ease(wake.value, BEAT.heart[0], BEAT.gold[1]), transform: [{ rotate: `${-clock.value * 720}deg` }, { scale: 1 + 0.02 * swell(breath.value) }] }));
  const ring1 = useAnimatedStyle(() => ({ opacity: 0.34 + 0.12 * swell(breath.value) + 0.5 * ease(wake.value, BEAT.heart[1], BEAT.gold[1]), transform: [{ rotate: `${clock.value * 1080}deg` }] }));
  const ring2 = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.ring2[0], BEAT.ring2[1]); return { opacity: 0.85 * t, transform: [{ rotate: `${-clock.value * 900 - (1 - t) * 40}deg` }, { scale: 0.62 + 0.38 * t }] }; });
  const ring3 = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.ring3[0], BEAT.ring3[1]); return { opacity: 0.75 * t, transform: [{ rotate: `${clock.value * 700 + (1 - t) * 40}deg` }, { scale: 0.62 + 0.38 * t }] }; });
  const ring4 = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.ring4[0], BEAT.ring4[1]); return { opacity: 0.6 * t, transform: [{ rotate: `${-clock.value * 500 - (1 - t) * 30}deg` }, { scale: 0.62 + 0.38 * t }] }; });
  // The light starts at the heart: a glow, then a circle of gold that opens until it is the whole body.
  const heart = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.heart[0], BEAT.heart[1]); return { opacity: t * (1 - ease(wake.value, BEAT.gold[0] + 0.1, BEAT.gold[1])), transform: [{ scale: 0.2 + 0.8 * t + 0.08 * Math.sin(clock.value * 2400) }] }; });
  const gild = useAnimatedStyle(() => { const r = goldR * ease(wake.value, BEAT.gold[0], BEAT.gold[1]); return { left: hx - r, top: hy - r, width: r * 2, height: r * 2, borderRadius: r }; });
  const gildIn = useAnimatedStyle(() => { const r = goldR * ease(wake.value, BEAT.gold[0], BEAT.gold[1]); return { left: -(hx - r), top: -(hy - r) }; });
  const rim = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.gold[0], BEAT.gold[1]); const r = goldR * t; return { opacity: t > 0 && t < 1 ? 0.45 * (1 - t * t) : 0, left: hx - r, top: hy - r, width: r * 2, height: r * 2, borderRadius: r }; });
  const swap = useAnimatedStyle(() => ({ opacity: wake.value >= BEAT.reach[0] ? 1 : 0 }));
  const unswap = useAnimatedStyle(() => ({ opacity: wake.value >= BEAT.reach[0] ? 0 : 1 }));
  const arm = useAnimatedStyle(() => ({ transform: [{ rotate: `${SAGE_TURN * (1 - ease(wake.value, BEAT.reach[0], BEAT.reach[1]))}deg` }] }));
  const wave = useAnimatedStyle(() => { const t = seg(wake.value, BEAT.wave[0], BEAT.wave[1]); const e = 1 - (1 - t) * (1 - t) * (1 - t); return { opacity: t > 0 ? 1 - t * t : 0, transform: [{ scale: 0.04 + 0.96 * e }] }; });
  const pool = useAnimatedStyle(() => ({ opacity: 0.4 + 0.2 * swell(breath.value) + 0.4 * ease(wake.value, BEAT.heart[0], BEAT.wave[1]), transform: [{ scaleX: 1 + 0.6 * ease(wake.value, BEAT.wave[0], BEAT.wave[1]) }] }));
  const lotus = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.lotus[0], BEAT.lotus[1]); return { transform: [{ scaleX: 1 + 0.16 * t }, { scaleY: 1 + 0.2 * t }] }; });
  const aura = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.aura[0], BEAT.aura[1]); return { opacity: t * (0.85 + 0.15 * Math.sin(clock.value * 1200)), transform: [{ scale: 0.4 + 0.9 * t }] }; });
  const raysA = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.aura[0], BEAT.aura[1]); return { opacity: 0.16 + 0.1 * swell(breath.value) + 0.6 * t, transform: [{ rotate: `${clock.value * 360 + t * 40}deg` }, { scale: 1 + 0.9 * t }] }; });
  const bloom = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.swell[0], BEAT.swell[1]); return { opacity: Math.min(1, t * 2), transform: [{ scale: 0.1 + t * 1.2 }] }; });
  const ui = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, wake.value * 14) }));
  const inhale = useAnimatedStyle(() => ({ opacity: (1 - Math.min(1, wake.value * 14)) * Math.max(0, Math.sin(breath.value * Math.PI * 2)) }));
  const exhale = useAnimatedStyle(() => ({ opacity: (1 - Math.min(1, wake.value * 14)) * Math.max(0, -Math.sin(breath.value * Math.PI * 2)) }));
  const ringA = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - ring.value), transform: [{ scale: 1 + 0.45 * ring.value }] }));

  const hello = name ? `${greet(Math.floor(min / 60))}, ${name}.` : 'Welcome back.';
  const line = LINES[Number(day.slice(8, 10)) % LINES.length]!;
  const stage = { W, H, cx, headY, groundY, size: size * 1.12 };
  const B = reach * 2;
  const morning = { x: W * 0.13, y: Math.max(insets.top + 150, groundY - size * 0.62) };
  const waveW = Math.max(W, size) * 2.1;
  const disc = (r: number) => ({ position: 'absolute' as const, left: cx - r, top: headY - r, width: r * 2, height: r * 2 });

  return (
    <Animated.View testID={opening ? 'lock-opening' : 'lock-screen'} style={[FILL, { backgroundColor: '#0d0b24', overflow: 'hidden' }, root]}>
      {/* Night, with the dawn laid over it as he wakes. */}
      <Sky id="night" stops={['#0a0820', '#1e1650', '#47296c', '#8a4a6e']} />
      <Animated.View pointerEvents="none" style={[FILL, { opacity: 0 }, dawn]}><Sky id="dawn" stops={['#f6a56a', '#ffc98a', '#ffe3ae', '#fff4d8']} /></Animated.View>
      {reduce ? null : STARS.map((s, i) => <Star key={i} x={s.x * W} y={s.y * H} size={s.s} phase={s.p} clock={clock} wake={wake} />)}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: morning.x - 20, top: morning.y - 20, width: 40, height: 40, opacity: 0 }, star]}><Glint size={40} /></Animated.View>
      <Land W={W} H={H} groundY={groundY} size={size} dawn={dawn} />
      <Tree {...stage} wake={wake} from={BEAT.tree[0]} to={BEAT.tree[1]} tint="rgba(30,20,74,0.72)" />
      {reduce ? null : MOTES.map((m, i) => <Mote key={i} x={m.x * W} size={m.s} ms={m.ms} phase={m.p} clock={clock} from={groundY + 10} rise={size * 1.5} />)}

      {/* Behind the head: the wide light, the rays, and the mandala, ring inside ring. */}
      <Animated.View pointerEvents="none" style={[disc(size * 1.2), { opacity: 0 }, aura]}><Glow size={size * 2.4} soft /></Animated.View>
      <Animated.View pointerEvents="none" style={[disc(size), raysA]}><Rays size={size * 2} /></Animated.View>
      <Animated.View pointerEvents="none" style={[disc(R[3]), { opacity: 0 }, ring4]}><Mandala size={R[3] * 2} ring={3} /></Animated.View>
      <Animated.View pointerEvents="none" style={[disc(R[2]), { opacity: 0 }, ring3]}><Mandala size={R[2] * 2} ring={2} /></Animated.View>
      <Animated.View pointerEvents="none" style={[disc(R[1]), { opacity: 0 }, ring2]}><Mandala size={R[1] * 2} ring={3} /></Animated.View>
      <Animated.View pointerEvents="none" style={[disc(R[0]), ring1]}><Mandala size={R[0] * 2} ring={1} /></Animated.View>
      <Animated.View pointerEvents="none" style={[disc(size * 0.34), ring0]}><Mandala size={size * 0.68} ring={0} /></Animated.View>
      <Animated.View pointerEvents="none" style={[disc(size * 0.5), haloA]}><Glow size={size} /></Animated.View>

      {/* The ground under him: a pool of light, and the rings that roll out when he touches it. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: cx - size * 0.7, top: groundY - size * 0.09, width: size * 1.4, height: size * 0.18 }, pool]}><Pool w={size * 1.4} h={size * 0.18} /></Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: touchX - waveW / 2, top: touchY - waveW * 0.11, width: waveW, height: waveW * 0.22, opacity: 0 }, wave]}><Waves w={waveW} h={waveW * 0.22} /></Animated.View>

      <Animated.View style={[{ position: 'absolute', left, top, width: size, height: tall, transformOrigin: 'bottom' }, body]} accessible accessibilityRole="image" accessibilityLabel="A figure meditating on a lotus">
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -size * 0.08, top: 340 * k, width: size * 1.16, height: size * 1.16 * 0.21, transformOrigin: 'bottom' }, lotus]}><Lotus size={size * 1.16} row="back" id="lb" /></Animated.View>
        <Sage size={size} tone="night" id="night" />
        {/* The gold, opening from the heart. */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', overflow: 'hidden', left: hx, top: hy, width: 0, height: 0 }, gild]}>
          <Animated.View style={[{ position: 'absolute', width: size, height: tall }, gildIn]}>
            <Animated.View style={unswap}><Sage size={size} tone="gold" id="gold" /></Animated.View>
            <Animated.View style={[{ position: 'absolute', left: 0, top: 0, opacity: 0 }, swap]}><Sage size={size} tone="gold" id="gold2" reach /></Animated.View>
          </Animated.View>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', borderWidth: 1, borderColor: '#fffbe6', opacity: 0 }, rim]} />
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: hx - size * 0.2, top: hy - size * 0.2, width: size * 0.4, height: size * 0.4, opacity: 0 }, heart]}><Glow size={size * 0.4} white /></Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, opacity: 0 }, swap]}>
          <Animated.View style={[{ transformOrigin: `${SAGE_ELBOW.x * k}px ${SAGE_ELBOW.y * k}px` }, arm]}><SageArm size={size} id="arm" /></Animated.View>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -size * 0.08, top: 350 * k, width: size * 1.16, height: size * 1.16 * 0.21, transformOrigin: 'bottom' }, lotus]}><Lotus size={size * 1.16} row="front" id="lf" /></Animated.View>
      </Animated.View>

      {reduce ? null : PETALS.map((f, i) => <Petal key={i} {...f} W={W} from={headY - size * 0.8} drop={groundY - headY + size} wake={wake} />)}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: cx - B / 2, top: headY - B / 2, width: B, height: B, opacity: 0 }, bloom]}><Bloom size={B} /></Animated.View>

      <View style={{ flex: 1, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20, paddingHorizontal: 28, alignItems: 'center' }}>
        <Animated.View style={[{ alignItems: 'center' }, ui]} accessible accessibilityLabel={`${formatTime(min)}, ${formatDay(day, 'long')}`}>
          <T size={15} lh={20} w={600} color={SOFT} style={SHADE}>{formatDay(day, 'long')}</T>
          <T size={60} lh={64} w={800} title em={-0.03} color={CREAM} style={SHADE}>{formatTime(min).replace(/ (am|pm)$/, '')}</T>
        </Animated.View>
        <View style={{ flex: 1 }} />
        <Animated.View style={[{ alignItems: 'center', gap: 4, marginBottom: 10 }, ui]}>
          <T size={20} lh={26} w={700} color={CREAM} center style={SHADE}>{hello}</T>
          <T size={15} lh={21} color={SOFT} center style={SHADE}>{line}</T>
          {reduce ? null : (
            <View style={{ height: 22, alignSelf: 'stretch', marginTop: 4 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <Animated.View style={[{ position: 'absolute', left: 0, right: 0, alignItems: 'center' }, inhale]}><T size={15} lh={22} w={700} color={GOLD}>Breathe in</T></Animated.View>
              <Animated.View style={[{ position: 'absolute', left: 0, right: 0, alignItems: 'center' }, exhale]}><T size={15} lh={22} w={700} color={GOLD}>Breathe out</T></Animated.View>
            </View>
          )}
        </Animated.View>

        {/* Once unlocked the controls leave at once: nothing to press while the light plays. */}
        <Animated.View style={[{ alignItems: 'center', gap: 12, alignSelf: 'stretch', minHeight: 150 }, ui]}>
          {opening ? null : bio ? (
            <>
              <View style={{ width: 96, height: 96, alignItems: 'center', justifyContent: 'center' }}>
                <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: 96, height: 96, borderRadius: 48, borderWidth: 2.5, borderColor: GOLD }, ringA]} />
                <Pressable onPress={onBio} disabled={asking || opening} accessibilityRole="button" accessibilityLabel={`Unlock with ${bioName()}`}
                  style={({ pressed }) => ({ width: 82, height: 82, borderRadius: 41, backgroundColor: 'rgba(255,207,107,0.16)', borderWidth: 2, borderColor: GOLD, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.94 : 1 }] })}>
                  <Icon name="finger" size={38} color={GOLD} />
                </Pressable>
              </View>
              <T size={15} lh={20} w={600} color={SOFT} accessibilityLiveRegion="polite">{asking ? (Platform.OS === 'ios' ? 'Look at your iPhone' : 'Touch the sensor') : `Tap to use ${Platform.OS === 'ios' ? 'Face ID' : 'your fingerprint'}`}</T>
              <Pressable onPress={onPin} disabled={opening} accessibilityRole="button" style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' }}>
                <T size={15} lh={20} w={600} color={CREAM} style={{ textDecorationLine: 'underline' }}>Use phone PIN instead</T>
              </Pressable>
            </>
          ) : (
            <Pressable onPress={onPin} disabled={asking || opening} accessibilityRole="button" accessibilityLabel="Unlock"
              style={({ pressed }) => ({ minHeight: 56, alignSelf: 'stretch', borderRadius: 28, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
              <T size={17} w={700} color={INK}>Unlock with phone PIN</T>
            </Pressable>
          )}
          {opening ? null : extra}
        </Animated.View>
      </View>

      {/* While the story plays, one tap anywhere lets it go. */}
      {opening ? <Pressable testID="lock-skip" onPress={skip} accessibilityRole="button" accessibilityLabel="Skip" style={FILL} /> : null}
    </Animated.View>
  );
}

function Sky({ id, stops }: { id: string; stops: [string, string, string, string] }) {
  return (
    <Svg style={{ position: 'absolute', top: 0, left: 0 }} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
      <Defs><LinearGradient id={`aw-sky-${id}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={stops[0]} /><Stop offset="0.42" stopColor={stops[1]} /><Stop offset="0.68" stopColor={stops[2]} /><Stop offset="1" stopColor={stops[3]} /></LinearGradient></Defs>
      <Rect width="100" height="100" fill={`url(#aw-sky-${id})`} />
    </Svg>
  );
}

/** Far hills, and the rise he sits on. Each has a night coat and a dawn coat. */
function Land({ W, H, groundY, size, dawn }: { W: number; H: number; groundY: number; size: number; dawn: ReturnType<typeof useAnimatedStyle> }) {
  const y0 = groundY - size * 0.3;
  const h = H - y0;
  const g = groundY - y0;
  const far = `M0 ${g * 0.5} C ${W * 0.16} ${g * 0.05}, ${W * 0.3} ${g * 0.5}, ${W * 0.46} ${g * 0.3} S ${W * 0.8} ${-g * 0.1}, ${W} ${g * 0.42} V ${h} H 0 Z`;
  const mid = `M0 ${g * 0.92} C ${W * 0.2} ${g * 0.55}, ${W * 0.36} ${g * 0.9}, ${W * 0.56} ${g * 0.74} S ${W * 0.88} ${g * 0.56}, ${W} ${g * 0.8} V ${h} H 0 Z`;
  const rise = `M0 ${g + 46} C ${W * 0.16} ${g + 10}, ${W * 0.3} ${g - 2}, ${W * 0.5} ${g - 4} C ${W * 0.7} ${g - 2}, ${W * 0.84} ${g + 10}, ${W} ${g + 46} V ${h} H 0 Z`;
  const coat = (id: string, c: { far: string; mid: string; top: string; low: string; edge: string }) => (
    <Svg width={W} height={h}>
      <Defs><LinearGradient id={`aw-rise-${id}`} x1="0" y1={g} x2="0" y2={h} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={c.top} /><Stop offset="1" stopColor={c.low} /></LinearGradient></Defs>
      <Path d={far} fill={c.far} opacity={0.8} />
      <Path d={mid} fill={c.mid} />
      <Path d={rise} fill={`url(#aw-rise-${id})`} />
      <Path d={`M0 ${g + 46} C ${W * 0.16} ${g + 10}, ${W * 0.3} ${g - 2}, ${W * 0.5} ${g - 4} C ${W * 0.7} ${g - 2}, ${W * 0.84} ${g + 10}, ${W} ${g + 46}`} fill="none" stroke={c.edge} strokeOpacity={0.35} strokeWidth={1.2} />
    </Svg>
  );
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: y0, width: W, height: h }}>
      {coat('n', { far: '#3a2a78', mid: '#2b1f62', top: '#2a1d5e', low: '#120c2e', edge: '#ffcf6b' })}
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, opacity: 0 }, dawn]}>{coat('d', { far: '#f0b07a', mid: '#dc8f60', top: '#a85a52', low: '#4a2436', edge: '#fff3c4' })}</Animated.View>
    </View>
  );
}

function Rays({ size }: { size: number }) {
  const c = size / 2;
  return (
    <Svg width={size} height={size}>
      <Defs><RadialGradient id="aw-ray" cx={c} cy={c} r={c} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#fff2c2" stopOpacity="0.9" /><Stop offset="0.5" stopColor="#ffcf6b" stopOpacity="0.32" /><Stop offset="1" stopColor="#ffcf6b" stopOpacity="0" /></RadialGradient></Defs>
      <G>
        {Array.from({ length: RAYS }, (_, i) => {
          const a = (i / RAYS) * Math.PI * 2;
          const w = i % 2 ? 0.035 : 0.07;
          return <Path key={i} d={`M${c} ${c} L${(c + Math.cos(a - w) * c).toFixed(1)} ${(c + Math.sin(a - w) * c).toFixed(1)} L${(c + Math.cos(a + w) * c).toFixed(1)} ${(c + Math.sin(a + w) * c).toFixed(1)} Z`} fill="url(#aw-ray)" />;
        })}
      </G>
    </Svg>
  );
}

function Glow({ size, soft = false, white = false }: { size: number; soft?: boolean; white?: boolean }) {
  const c = size / 2;
  const id = soft ? 'aw-aura' : white ? 'aw-heart' : 'aw-halo';
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx={c} cy={c} r={c} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={white ? '#ffffff' : '#fff6d6'} stopOpacity={soft ? 0.75 : 1} />
          <Stop offset="0.28" stopColor={white ? '#fff6d6' : '#ffe08a'} stopOpacity={soft ? 0.5 : 0.85} />
          <Stop offset="0.6" stopColor="#ffb85c" stopOpacity={soft ? 0.2 : 0.3} />
          <Stop offset="1" stopColor="#ff9a4d" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx={c} cy={c} r={c} fill={`url(#${id})`} />
    </Svg>
  );
}

function Bloom({ size }: { size: number }) {
  const c = size / 2;
  return (
    <Svg width={size} height={size}>
      <Defs><RadialGradient id="aw-bloom" cx={c} cy={c} r={c} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#ffffff" stopOpacity="1" /><Stop offset="0.45" stopColor="#fff6dc" stopOpacity="1" /><Stop offset="0.75" stopColor="#ffe08a" stopOpacity="0.85" /><Stop offset="1" stopColor="#ffb85c" stopOpacity="0" /></RadialGradient></Defs>
      <Circle cx={c} cy={c} r={c} fill="url(#aw-bloom)" />
    </Svg>
  );
}

function Pool({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h}>
      <Defs><RadialGradient id="aw-pool" cx={w / 2} cy={h / 2} r={w / 2} gradientUnits="userSpaceOnUse" gradientTransform={`translate(0 ${(h / 2) * (1 - h / w)}) scale(1 ${h / w})`}><Stop offset="0" stopColor="#ffd98a" stopOpacity="0.8" /><Stop offset="0.5" stopColor="#ff9f6b" stopOpacity="0.25" /><Stop offset="1" stopColor="#ff9f6b" stopOpacity="0" /></RadialGradient></Defs>
      <Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill="url(#aw-pool)" />
    </Svg>
  );
}

/** Rings of light lying flat on the ground, one inside the next. Drawn full size and grown from a point. */
function Waves({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h}>
      {[1, 0.74, 0.5, 0.28].map((f, i) => <Ellipse key={i} cx={w / 2} cy={h / 2} rx={(w / 2 - 4) * f} ry={(h / 2 - 4) * f} fill="none" stroke={i % 2 ? '#ffcf6b' : '#fff6dc'} strokeWidth={i === 0 ? 3 : 2} strokeOpacity={1 - i * 0.16} />)}
    </Svg>
  );
}

/** A four-point star: the morning star. */
function Glint({ size }: { size: number }) {
  const c = size / 2;
  return (
    <Svg width={size} height={size}>
      <Defs><RadialGradient id="aw-glint" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#ffffff" stopOpacity="1" /><Stop offset="0.35" stopColor="#fff3c0" stopOpacity="0.55" /><Stop offset="1" stopColor="#ffcf6b" stopOpacity="0" /></RadialGradient></Defs>
      <Circle cx={c} cy={c} r={c} fill="url(#aw-glint)" />
      <Path d={`M${c} 0 L${c + 2.2} ${c - 2.2} L${size} ${c} L${c + 2.2} ${c + 2.2} L${c} ${size} L${c - 2.2} ${c + 2.2} L0 ${c} L${c - 2.2} ${c - 2.2} Z`} fill="#ffffff" />
    </Svg>
  );
}

function Star({ x, y, size, phase, clock, wake }: { x: number; y: number; size: number; phase: number; clock: SharedValue<number>; wake: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock.value * 260 + phase))) * (1 - ease(wake.value, BEAT.dawn[0], BEAT.dawn[1])) }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size / 2, backgroundColor: '#fff8dc' }, style]} />;
}

function Mote({ x, size, ms, phase, clock, from, rise }: { x: number; size: number; ms: number; phase: number; clock: SharedValue<number>; from: number; rise: number }) {
  const style = useAnimatedStyle(() => {
    const p = ((clock.value * 120000) / ms + phase) % 1;
    return { opacity: Math.sin(p * Math.PI) * 0.8, transform: [{ translateY: -p * rise }, { translateX: Math.sin(p * 12.56 + phase * 6) * 10 }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, top: from, width: size, height: size, borderRadius: size, backgroundColor: GOLD }, style]} />;
}

/** A flower petal let go by the tree: it falls, sways and turns. */
function Petal({ x, sway, at, spin, s, pink, W, from, drop, wake }: { x: number; sway: number; at: number; spin: number; s: number; pink: boolean; W: number; from: number; drop: number; wake: SharedValue<number> }) {
  const a = BEAT.petals[0] + at * (BEAT.petals[1] - BEAT.petals[0]) * 0.6;
  const style = useAnimatedStyle(() => {
    const t = seg(wake.value, a, a + 0.34);
    return { opacity: t > 0 ? Math.min(1, t * 6) * (1 - t * t * 0.6) : 0, transform: [{ translateY: t * drop }, { translateX: Math.sin(t * 7 + at * 9) * sway }, { rotate: `${t * spin}deg` }, { scaleX: 0.5 + 0.5 * Math.cos(t * 11 + at * 5) }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x * W, top: from, width: s, height: s * 1.4, borderTopLeftRadius: s, borderTopRightRadius: s * 0.2, borderBottomRightRadius: s, borderBottomLeftRadius: s * 0.2, backgroundColor: pink ? '#ffc2d4' : '#fff3c0', opacity: 0 }, style]} />;
}
