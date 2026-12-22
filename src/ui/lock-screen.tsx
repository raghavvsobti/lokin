import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';

import { Icon } from './icon';
import { ClassicLock } from './lock/classic';
import { BOX, Buddha, METALS, OpenEyes, URNA } from './lock/buddha';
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
export const OPEN_MS = 880;
const FADE_MS = 260;

const RAYS = 20;
// Sparks thrown out from the brow as the eyes open.
const SPARKS = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2 + (i % 2 ? 0.1 : 0));
const METAL: Record<Scene, keyof typeof METALS> = { night: 'bronze', dawn: 'dawn', dusk: 'dusk', gold: 'gold' };
// Words sit on a bright sky at dawn, so they go dark there.
const INK_ON: Record<Scene, { main: string; soft: string }> = { night: { main: CREAM, soft: SOFT }, gold: { main: CREAM, soft: SOFT }, dusk: { main: CREAM, soft: SOFT }, dawn: { main: CREAM, soft: 'rgba(251,248,241,0.86)' } };

/**
 * The App lock cover: a statue of the Buddha in meditation, in the scene the person picked (a temple
 * at night, sunrise over mountains, gold under one light, or whichever fits the hour). It breathes
 * slowly. Unlocking opens its eyes and the light from the brow floods the screen into the app, in
 * under a second. Fixed colours, the same in every theme.
 */
export function LockScreen(p: LockScreenProps) {
  return p.look === 'classic' ? <ClassicLock {...p} /> : <StatueLock {...p} />;
}

function StatueLock({ name, bio, asking, onBio, onPin, extra, opening = false, onOpened, look = 'auto' }: LockScreenProps) {
  const insets = useSafeAreaInsets();
  const { width: W, height: H } = useWindowDimensions();
  const reduce = useReducedMotion();
  const breath = useSharedValue(0);
  const clock = useSharedValue(0);
  const wake = useSharedValue(0);
  const fade = useSharedValue(1);
  const ring = useSharedValue(0);

  useEffect(() => {
    if (reduce) return;
    // About five breaths a minute. One linear clock drives the body and the light.
    breath.value = withRepeat(withTiming(1, { duration: 11000, easing: Easing.linear }), -1);
    clock.value = withRepeat(withTiming(1, { duration: 120000, easing: Easing.linear }), -1);
    ring.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1, false);
  }, [reduce, breath, clock, ring]);

  useEffect(() => {
    if (!opening) return;
    haptic.success();
    const done = () => onOpened?.();
    if (reduce) { done(); return; }
    wake.value = withTiming(1, { duration: OPEN_MS - FADE_MS, easing: Easing.bezier(0.3, 0, 0.3, 1) });
    fade.value = withDelay(OPEN_MS - FADE_MS, withTiming(0, { duration: FADE_MS, easing: Easing.out(Easing.quad) }, (fin) => { if (fin) runOnJS(done)(); }));
  }, [opening, reduce, wake, fade, onOpened]);

  const at = useNow();
  const min = minOf(at);
  const day = dayKey(at);
  const scene = sceneAt(look, Math.floor(min / 60));
  const ink = INK_ON[scene];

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

  const root = useAnimatedStyle(() => ({ opacity: fade.value }));
  const body = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.012 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)) }] }));
  const eyes = useAnimatedStyle(() => ({ opacity: Math.min(1, wake.value / 0.16) }));
  const aura = useAnimatedStyle(() => ({ opacity: 0.5 + 0.3 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)), transform: [{ scale: 0.94 + 0.1 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)) }] }));
  const raysA = useAnimatedStyle(() => { const t = Math.max(0, (wake.value - 0.18) / 0.82); return { opacity: Math.min(1, t * 2.2), transform: [{ rotate: `${clock.value * 360 + t * 50}deg` }, { scale: 0.5 + 2.6 * t }] }; });
  // The flood: light that starts at the brow and grows past every corner.
  const bloom = useAnimatedStyle(() => { const t = Math.max(0, (wake.value - 0.3) / 0.7); return { opacity: Math.min(1, t * 3), transform: [{ scale: 0.05 + t * t * 1.26 }] }; });
  const white = useAnimatedStyle(() => ({ opacity: Math.max(0, (wake.value - 0.6) / 0.4) }));
  const ui = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, wake.value * 4) }));
  const ringA = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - ring.value), transform: [{ scale: 1 + 0.45 * ring.value }] }));

  const hello = name ? `${greet(Math.floor(min / 60))}, ${name}.` : 'Welcome back.';
  const line = LINES[Number(day.slice(8, 10)) % LINES.length]!;
  const B = reach * 2;

  return (
    <Animated.View testID={opening ? 'lock-opening' : 'lock-screen'} pointerEvents={opening ? 'none' : 'auto'} style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#07060f', overflow: 'hidden' }, root]}>
      <SceneView scene={scene} W={W} H={H} cx={headX} headY={headY} groundY={groundY} size={size} clock={clock} breath={breath} wake={wake} still={reduce} />

      {/* The statue, with a soft light behind the head at night. */}
      {scene === 'night' ? (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: headX - size * 0.42, top: headY - size * 0.42, width: size * 0.84, height: size * 0.84 }, aura]}>
          <Glow size={size * 0.84} />
        </Animated.View>
      ) : null}
      <Animated.View style={[{ position: 'absolute', left, top, width: size, height: size * ratio, transformOrigin: 'bottom' }, body]} accessible accessibilityRole="image" accessibilityLabel="A figure meditating on a lotus">
        <Buddha size={size} metal={METALS[METAL[scene]]} id="statue" />
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, eyes]}>
          <OpenEyes size={size} id="eyes" />
        </Animated.View>
      </Animated.View>

      {/* The awakening: rays, sparks, then the flood of light. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: headX - size, top: headY - size, width: size * 2, height: size * 2, opacity: 0 }, raysA]}>
        <Rays size={size * 2} />
      </Animated.View>
      {reduce ? null : SPARKS.map((a, i) => <Spark key={i} angle={a} i={i} x={headX} y={headY} reach={reach * 0.8} wake={wake} />)}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: headX - B / 2, top: headY - B / 2, width: B, height: B, opacity: 0 }, bloom]}>
        <Bloom size={B} />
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

      {/* The last of the light: the whole screen goes warm white, then clears to the app. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#fff6dc', opacity: 0 }, white]} />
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

function Spark({ angle, i, x, y, reach, wake }: { angle: number; i: number; x: number; y: number; reach: number; wake: SharedValue<number> }) {
  const d = 3 + (i % 3);
  const far = reach * (0.6 + (i % 5) * 0.1);
  const style = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (wake.value - 0.1) / 0.6));
    const e = 1 - (1 - t) * (1 - t);
    return { opacity: t > 0 ? 1 - t : 0, transform: [{ translateX: Math.cos(angle) * far * e }, { translateY: Math.sin(angle) * far * e }, { scale: 1 + t }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: d, backgroundColor: i % 3 ? '#fff6dc' : '#ffcf6b', opacity: 0 }, style]} />;
}
