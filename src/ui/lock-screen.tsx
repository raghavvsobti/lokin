import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { cancelAnimation } from 'react-native-reanimated';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { Icon } from './icon';
import { AwakeningLock } from './lock/awakening';
import { ClassicLock } from './lock/classic';
import { BOX, Buddha, ELBOW, ForeDown, LAP_TURN, METALS, TOUCH, URNA } from './lock/buddha';
import { Tree } from './lock/tree';
import { SceneView, sceneAt, type LockLook, type Scene } from './lock/scenes';
import { T } from './text';
import { bio as bioName } from '@/lib/bio';
import { formatDay, formatTime } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { dayKey, minOf, useNow } from '@/lib/time';

const CREAM = '#fbf8f1';
const SOFT = 'rgba(251,248,241,0.72)';
const GOLD = '#ffcf6b';
const INK = '#17140f';

export type LockScreenProps = {
  /** First name, or empty before one is set. */
  name: string;
  /** The phone has a fingerprint or face set up. */
  bio: boolean;
  /** A system unlock sheet is open right now. */
  asking: boolean;
  onBio: () => void;
  onPin: () => void;
  /** Shown under the buttons (the emergency card). */
  extra?: ReactNode;
  /** Unlocked: play the awakening, then call `onOpened`. */
  opening?: boolean;
  onOpened?: () => void;
  /** The scene the person picked. `auto` follows the clock. */
  look?: LockLook;
  /** Stretches or shortens the unlock animation: 1 is its normal length. */
  pace?: number;
};

// One calm line under the greeting. Nothing personal: the lock screen shows no data. It changes daily.
const LINES = [
  'Breathe in. Breathe out. Then begin.',
  'Stillness first. Everything else after.',
  'This moment is enough.',
  'Let the mind settle like water.',
  'Peace is already inside. Come in.',
  'One breath at a time.',
  'Be here now.',
];

const greet = (h: number) => (h < 5 ? 'Up late' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : h < 22 ? 'Evening' : 'Up late');

/** How long the awakening plays before the app shows, in ms. */
/** The awakening, then the fade into the app. A tap skips both. */
const STORY_MS = 3500;
const FADE_MS = 450;
export const OPEN_MS = STORY_MS + FADE_MS;
const SKIP_MS = 180;
const HUSH_MS = 160;
// The beats of the story, as shares of STORY_MS.
const BEAT = { spark: [0, 0.1], eyes: [0.08, 0.2], halo: [0.14, 0.34], gold: [0.2, 0.46], reach: [0.44, 0.56], wave: [0.56, 0.82], tree: [0.56, 0.86], petals: [0.6, 1], aura: [0.5, 0.92], swell: [0.84, 1] } as const;

const RAYS = 20;
// Before he wakes the statue is cold stone, except against the sun, where it is a dark shape.
const ASLEEP: Record<Scene, keyof typeof METALS> = { night: 'stone', gold: 'stone', dawn: 'dawn', dusk: 'dusk' };
const TREE: Record<Scene, string> = { night: '#0d0a1c', gold: '#0b0805', dawn: '#2a1626', dusk: '#150b1c' };
// Petals that fall once the tree is alight: where each starts, how far it sways, when it lets go.
const PETALS = Array.from({ length: 12 }, (_, i) => { const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1; return { x: r(1), sway: 14 + r(2) * 26, at: r(3) * 0.55, spin: (r(4) - 0.5) * 900, s: 7 + r(5) * 6, pink: i % 3 !== 0 }; });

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

/**
 * The App lock cover: a stone Buddha sitting in the dark under the bodhi tree, in the scene the
 * person picked. Unlocking plays the night of the awakening: a spark at the brow (the eyes stay closed),
 * the halo lights, gold runs down the stone, the right hand reaches down and touches the earth, a
 * wave of light rolls out, the tree catches light leaf by leaf, petals fall, and the light grows
 * into the app. A tap anywhere skips it. Fixed colours, the same in every theme.
 */
export function LockScreen(p: LockScreenProps) {
  return p.look === 'classic' ? <ClassicLock {...p} /> : p.look === 'bodhi' ? <AwakeningLock {...p} /> : <StatueLock {...p} />;
}

function StatueLock({ name, bio, asking, onBio, onPin, extra, opening = false, onOpened, look = 'auto', pace = 1 }: LockScreenProps) {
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
    // About five breaths a minute. One linear clock drives the body and the light.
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
    const story = STORY_MS * pace;
    // A short hush first: the phone's own unlock sheet is still sliding away, and frames drop while it does.
    wake.value = withDelay(HUSH_MS, withTiming(1, { duration: story, easing: Easing.linear }));
    fade.value = withDelay(HUSH_MS + story, withTiming(0, { duration: FADE_MS * pace, easing: Easing.out(Easing.quad) }, (fin) => { if (fin) runOnJS(finish)(); }));
    // The hand meets the ground, then the light arrives: two beats the fingers can feel.
    beats.current = [setTimeout(() => haptic.success(), HUSH_MS + story * BEAT.wave[0]), setTimeout(() => haptic.tap(), HUSH_MS + story * BEAT.swell[0])];
    return () => beats.current.forEach(clearTimeout);
  }, [opening, reduce, pace, wake, fade, finish]);

  /** A tap during the story: the light lets go at once. */
  const skip = () => {
    if (!opening || ended.current) return;
    cancelAnimation(fade);
    fade.value = withTiming(0, { duration: SKIP_MS }, (fin) => { if (fin) runOnJS(finish)(); });
  };

  const at = useNow();
  const min = minOf(at);
  const day = dayKey(at);
  const scene = sceneAt(look, Math.floor(min / 60));

  // The statue stands between the clock and the buttons, as large as that space allows.
  const areaTop = insets.top + 128;
  const areaBot = H - insets.bottom - (bio ? 296 : 214);
  const ratio = BOX.h / BOX.w;
  const size = Math.max(150, Math.min(W * 0.9, 420, (areaBot - areaTop) / ratio));
  const k = size / BOX.w;
  const left = (W - size) / 2;
  const top = areaTop + Math.max(0, (areaBot - areaTop - size * ratio) / 2);
  const headX = W / 2;
  const headY = top + URNA.y * k;
  const groundY = top + 440 * k;
  const reach = Math.hypot(Math.max(headX, W - headX), Math.max(headY, H - headY));
  const touchX = left + TOUCH.x * k;
  const touchY = top + TOUCH.y * k;
  const tall = size * ratio;

  // The big lights are drawn small and stretched by the GPU. A glow drawn at full size is a picture
  // of many megabytes, made on the main thread the moment it first shows: that was the stutter.
  const LIGHT = 150;
  const auraK = (size * 2.2) / LIGHT;
  const raysK = (size * 2) / 260;
  const bloomK = (reach * 2) / LIGHT;
  const root = useAnimatedStyle(() => ({ opacity: fade.value }));
  const body = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.012 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)) }] }));
  // The dark over the scene lifts as he wakes.
  const veil = useAnimatedStyle(() => ({ opacity: 0.58 * (1 - ease(wake.value, BEAT.halo[0], BEAT.aura[1])) }));
  const spark = useAnimatedStyle(() => { const t = seg(wake.value, BEAT.spark[0], BEAT.spark[1]); return { opacity: t * (1 - seg(wake.value, BEAT.eyes[1], BEAT.halo[1])), transform: [{ scale: 0.2 + 1.1 * t + 0.25 * Math.sin(clock.value * 3000) * t }, { rotate: `${clock.value * 4000}deg` }] }; });
  const haloA = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.halo[0], BEAT.halo[1]); return { opacity: t, transform: [{ scale: 0.25 + 0.75 * t + 0.03 * Math.sin(clock.value * 900) }, { rotate: `${clock.value * 1400}deg` }] }; });
  // Gold runs down the stone from the crown: a window that opens downward over the golden statue.
  const pour = useAnimatedStyle(() => ({ transform: [{ translateY: -tall * (1 - ease(wake.value, BEAT.gold[0], BEAT.gold[1])) }] }));
  const pourIn = useAnimatedStyle(() => ({ transform: [{ translateY: tall * (1 - ease(wake.value, BEAT.gold[0], BEAT.gold[1])) }] }));
  const edge = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.gold[0], BEAT.gold[1]); return { opacity: t > 0 && t < 1 ? 1 : 0, transform: [{ translateY: tall * t }] }; });
  // Once all gold, the lap forearm gives way to the one that swings down to the earth.
  const swap = useAnimatedStyle(() => ({ opacity: wake.value >= BEAT.reach[0] ? 1 : 0 }));
  const unswap = useAnimatedStyle(() => ({ opacity: wake.value >= BEAT.reach[0] ? 0 : 1 }));
  const arm = useAnimatedStyle(() => ({ transform: [{ rotate: `${LAP_TURN * (1 - ease(wake.value, BEAT.reach[0], BEAT.reach[1]))}deg` }] }));
  const wave = useAnimatedStyle(() => { const t = seg(wake.value, BEAT.wave[0], BEAT.wave[1]); const e = 1 - (1 - t) * (1 - t); return { opacity: t > 0 ? (1 - t) * 0.95 : 0, transform: [{ scale: 0.1 + e * 3.4 }] }; });
  const wave2 = useAnimatedStyle(() => { const t = seg(wake.value, BEAT.wave[0] + 0.06, BEAT.wave[1] + 0.06); const e = 1 - (1 - t) * (1 - t); return { opacity: t > 0 ? (1 - t) * 0.7 : 0, transform: [{ scale: 0.1 + e * 3.4 }] }; });
  const ground = useAnimatedStyle(() => { const t = seg(wake.value, BEAT.wave[0], BEAT.wave[1]); return { opacity: t > 0 ? 0.9 * (1 - t * 0.5) : 0, transform: [{ scaleX: 0.05 + t * 1.4 }] }; });
  const aura = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.aura[0], BEAT.aura[1]); return { opacity: t * (0.8 + 0.2 * Math.sin(clock.value * 1200)), transform: [{ scale: (0.4 + 0.9 * t) * auraK }] }; });
  const raysA = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.aura[0], BEAT.aura[1]); return { opacity: 0.75 * t, transform: [{ rotate: `${clock.value * 2400}deg` }, { scale: (0.6 + 1.3 * t) * raysK }] }; });
  // The end: the light swells from the brow until it is the whole screen.
  const bloom = useAnimatedStyle(() => { const t = ease(wake.value, BEAT.swell[0], BEAT.swell[1]); return { opacity: Math.min(1, t * 2), transform: [{ scale: (0.1 + t * 1.2) * bloomK }] }; });
  const ui = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, wake.value * 14) }));
  const ringA = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - ring.value), transform: [{ scale: 1 + 0.45 * ring.value }] }));

  const hello = name ? `${greet(Math.floor(min / 60))}, ${name}.` : 'Welcome back.';
  const line = LINES[Number(day.slice(8, 10)) % LINES.length]!;
  const halo = size * 0.84;
  const stage = { W, H, cx: headX, headY, groundY, size };
  const ink = { main: CREAM, soft: SOFT };

  return (
    <Animated.View testID={opening ? 'lock-opening' : 'lock-screen'} style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#07060f', overflow: 'hidden' }, root]}>
      <SceneView scene={scene} {...stage} clock={clock} breath={breath} wake={wake} still={reduce} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#05040c', opacity: 0.58 }, veil]} />
      <Tree {...stage} wake={wake} from={BEAT.tree[0]} to={BEAT.tree[1]} tint={TREE[scene]} />

      {/* Behind him: the wide light, the turning rays and the ring of the halo. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: headX - LIGHT / 2, top: headY - LIGHT / 2, width: LIGHT, height: LIGHT, opacity: 0 }, aura]}>
        <Glow size={LIGHT} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: headX - 130, top: headY - 130, width: 260, height: 260, opacity: 0 }, raysA]}>
        <Rays size={260} />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: headX - halo / 2, top: headY - halo / 2, width: halo, height: halo, opacity: 0 }, haloA]}>
        <Halo size={halo} />
      </Animated.View>

      {/* The earth answers the touch: light along the ground and rings rolling out from the fingers. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: touchY - 3, width: W, height: 6, borderRadius: 3, backgroundColor: '#ffe9a8', opacity: 0 }, ground]} />
      {[wave, wave2].map((w, i) => <Animated.View key={i} pointerEvents="none" style={[{ position: 'absolute', left: touchX - size * 0.2, top: touchY - size * 0.035, width: size * 0.4, height: size * 0.07, borderRadius: size * 0.2, borderWidth: 1.5, borderColor: i ? '#ffcf6b' : '#fff6dc', opacity: 0 }, w]} />)}

      <Animated.View style={[{ position: 'absolute', left, top, width: size, height: tall, transformOrigin: 'bottom' }, body]} accessible accessibilityRole="image" accessibilityLabel="A figure meditating on a lotus">
        <Buddha size={size} metal={METALS[ASLEEP[scene]]} id="stone" />
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height: tall, overflow: 'hidden' }, pour]}>
          <Animated.View style={pourIn}>
            <Animated.View style={unswap}><Buddha size={size} metal={METALS.gold} id="gold" /></Animated.View>
            <Animated.View style={[{ position: 'absolute', left: 0, top: 0, opacity: 0 }, swap]}><Buddha size={size} metal={METALS.gold} id="gold2" fore="none" /></Animated.View>
          </Animated.View>
        </Animated.View>
        {/* The bright line where the gold is still running. */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: size * 0.08, top: -3, width: size * 0.84, height: 6, borderRadius: 3, backgroundColor: '#fffbe6', opacity: 0, shadowColor: '#ffd98a', shadowOpacity: 1, shadowRadius: 12 }, edge]} />
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, opacity: 0 }, swap]}>
          <Animated.View style={[{ transformOrigin: `${ELBOW.x * k}px ${ELBOW.y * k}px` }, arm]}>
            <ForeDown size={size} metal={METALS.gold} id="reach" />
          </Animated.View>
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: URNA.x * k - 17, top: URNA.y * k - 17, width: 34, height: 34, opacity: 0 }, spark]}>
          <Glint size={34} />
        </Animated.View>
      </Animated.View>

      {reduce ? null : PETALS.map((f, i) => <Petal key={i} {...f} W={W} from={headY - size * 0.7} drop={groundY - headY + size * 0.9} wake={wake} />)}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: headX - LIGHT / 2, top: headY - LIGHT / 2, width: LIGHT, height: LIGHT, opacity: 0 }, bloom]}>
        <Bloom size={LIGHT} />
      </Animated.View>

      <View style={{ flex: 1, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20, paddingHorizontal: 28, alignItems: 'center' }}>
        <Animated.View style={[{ alignItems: 'center' }, ui]} accessible accessibilityLabel={`${formatTime(min)}, ${formatDay(day, 'long')}`}>
          <T size={15} lh={20} w={600} color={ink.soft} style={SHADE}>{formatDay(day, 'long')}</T>
          <T size={60} lh={64} w={800} title em={-0.03} color={ink.main} style={SHADE}>{formatTime(min).replace(/ (am|pm)$/, '')}</T>
        </Animated.View>
        <View style={{ flex: 1 }} />
        <Animated.View style={[{ alignItems: 'center', gap: 4, marginBottom: 12 }, ui]}>
          <T size={20} lh={26} w={700} color={CREAM} center style={SHADE}>{hello}</T>
          <T size={15} lh={21} color={SOFT} center style={SHADE}>{line}</T>
        </Animated.View>

        {/* Once unlocked the controls leave at once: nothing to tap while the light plays. */}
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
      {opening ? <Pressable testID="lock-skip" onPress={skip} accessibilityRole="button" accessibilityLabel="Skip" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }} /> : null}
    </Animated.View>
  );
}

// Words stay readable over a bright sky or a lamp.
const SHADE = { textShadowColor: 'rgba(10,6,20,0.55)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 } as const;

function Rays({ size }: { size: number }) {
  const c = size / 2;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id="ray" cx={c} cy={c} r={c} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="0.95" />
          <Stop offset="0.5" stopColor="#ffdf8a" stopOpacity="0.4" />
          <Stop offset="1" stopColor="#ffcf6b" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <G>
        {Array.from({ length: RAYS }, (_, i) => {
          const a = (i / RAYS) * Math.PI * 2;
          const w = i % 2 ? 0.04 : 0.085;
          return <Path key={i} d={`M${c} ${c} L${(c + Math.cos(a - w) * c).toFixed(1)} ${(c + Math.sin(a - w) * c).toFixed(1)} L${(c + Math.cos(a + w) * c).toFixed(1)} ${(c + Math.sin(a + w) * c).toFixed(1)} Z`} fill="url(#ray)" />;
        })}
      </G>
    </Svg>
  );
}

function Glow({ size }: { size: number }) {
  const c = size / 2;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id="halo" cx={c} cy={c} r={c} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#ffe9b0" stopOpacity="0.6" />
          <Stop offset="0.5" stopColor="#ffb85c" stopOpacity="0.2" />
          <Stop offset="1" stopColor="#ff9a4d" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx={c} cy={c} r={c} fill="url(#halo)" />
      <Circle cx={c} cy={c} r={c * 0.78} fill="none" stroke="#ffd98a" strokeWidth={1.5} opacity={0.4} />
    </Svg>
  );
}

function Bloom({ size }: { size: number }) {
  const c = size / 2;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id="bloom" cx={c} cy={c} r={c} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#ffffff" stopOpacity="1" />
          <Stop offset="0.45" stopColor="#fff6dc" stopOpacity="1" />
          <Stop offset="0.75" stopColor="#ffe08a" stopOpacity="0.85" />
          <Stop offset="1" stopColor="#ffb85c" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx={c} cy={c} r={c} fill="url(#bloom)" />
    </Svg>
  );
}

/** The ring of the halo: two bands and a wreath of small flames. */
function Halo({ size }: { size: number }) {
  const c = size / 2;
  const r = c * 0.84;
  return (
    <Svg width={size} height={size}>
      <Circle cx={c} cy={c} r={r} fill="none" stroke="#ffe9a8" strokeWidth={3} />
      <Circle cx={c} cy={c} r={r * 0.9} fill="none" stroke="#ffcf6b" strokeWidth={1.2} opacity={0.8} />
      {Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2;
        const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r;
        const len = c * (i % 2 ? 0.1 : 0.16);
        const tx = c + Math.cos(a) * (r + len), ty = c + Math.sin(a) * (r + len);
        const nx = -Math.sin(a) * len * 0.36, ny = Math.cos(a) * len * 0.36;
        return <Path key={i} d={`M${(x + nx).toFixed(1)} ${(y + ny).toFixed(1)} Q${((x + tx) / 2 + nx * 0.6).toFixed(1)} ${((y + ty) / 2 + ny * 0.6).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)} Q${((x + tx) / 2 - nx * 0.6).toFixed(1)} ${((y + ty) / 2 - ny * 0.6).toFixed(1)} ${(x - nx).toFixed(1)} ${(y - ny).toFixed(1)} Z`} fill={i % 2 ? '#ffcf6b' : '#fff3c0'} opacity={0.9} />;
      })}
    </Svg>
  );
}

/** The first spark at the brow: a four-point star. */
function Glint({ size }: { size: number }) {
  const c = size / 2;
  return (
    <Svg width={size} height={size}>
      <Defs><RadialGradient id="glint" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#ffffff" stopOpacity="1" /><Stop offset="0.4" stopColor="#fff3c0" stopOpacity="0.5" /><Stop offset="1" stopColor="#ffcf6b" stopOpacity="0" /></RadialGradient></Defs>
      <Circle cx={c} cy={c} r={c} fill="url(#glint)" />
      <Path d={`M${c} 0 L${c + 2.5} ${c - 2.5} L${size} ${c} L${c + 2.5} ${c + 2.5} L${c} ${size} L${c - 2.5} ${c + 2.5} L0 ${c} L${c - 2.5} ${c - 2.5} Z`} fill="#ffffff" />
    </Svg>
  );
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
