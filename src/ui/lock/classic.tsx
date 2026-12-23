import { useEffect, type ReactNode } from 'react';
import { Platform, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Icon } from '../icon';
import { T } from '../text';
import { bio as bioName } from '@/lib/bio';
import { formatDay, formatTime } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { dayKey, minOf, useNow } from '@/lib/time';

const CREAM = '#fbf8f1';
const SOFT = 'rgba(251,248,241,0.72)';
const GOLD = '#ffcf6b';
const INK = '#17140f';

type LockScreenProps = {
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
  pace?: number;
  onOpened?: () => void;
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
const OPEN_MS = 1900;

// Stars: x, y as a share of the screen, size, and a phase so they twinkle out of step.
const STARS = Array.from({ length: 34 }, (_, i) => {
  const r = (n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return { x: r(1), y: r(2) * 0.55, s: 1 + r(3) * 2.2, p: r(4) * 6.28 };
});
// Motes of light that drift up through the scene.
const MOTES = Array.from({ length: 16 }, (_, i) => ({ x: 0.08 + ((i * 0.618) % 1) * 0.84, s: 2 + (i % 3), ms: 7000 + (i % 5) * 1300, p: (i * 0.37) % 1 }));
const RAYS = 18;
// Sparks thrown out from the head at the moment of awakening.
const SPARKS = Array.from({ length: 22 }, (_, i) => (i / 22) * Math.PI * 2 + (i % 2 ? 0.08 : 0));

// The seated figure, in a 200 by 210 box. Its head centre is at (100, 50).
const HEAD = { x: 100, y: 50 };
const BODY = 'M78 74 Q100 66 122 74 Q147 82 151 104 L157 152 Q100 168 43 152 L49 104 Q53 82 78 74 Z';
const LEGS = 'M16 182 Q26 152 70 150 Q100 157 130 150 Q174 152 184 182 Q188 200 160 204 L40 204 Q12 200 16 182 Z';
const ROBE = 'M78 74 Q92 96 86 126 Q84 142 100 152';

/**
 * The App lock cover: a figure meditating on a lotus under a night sky, breathing slowly with a soft
 * halo. Unlocking plays the awakening: the halo flares, rays turn, the lotus opens, dawn floods the
 * sky and the light washes into the app. Fixed colours, the same in every theme.
 */
/** The first lock cover, kept as a look to compare with: a plain figure on a lotus under a night sky. */
export function ClassicLock({ name, bio, asking, onBio, onPin, extra, opening = false, onOpened, pace = 1 }: LockScreenProps) {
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
    // About five breaths a minute: in for 5.5 s, out for 5.5 s. One linear clock drives the body, the halo and the words.
    breath.value = withRepeat(withTiming(1, { duration: 11000, easing: Easing.linear }), -1);
    clock.value = withRepeat(withTiming(1, { duration: 120000, easing: Easing.linear }), -1);
    ring.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.out(Easing.quad) }), -1, false);
  }, [reduce, breath, clock, ring]);

  useEffect(() => {
    if (!opening) return;
    haptic.success();
    const done = () => onOpened?.();
    if (reduce) { done(); return; }
    wake.value = withTiming(1, { duration: (OPEN_MS - 450) * pace, easing: Easing.bezier(0.45, 0, 0.2, 1) });
    fade.value = withDelay((OPEN_MS - 450) * pace, withTiming(0, { duration: 450 * pace, easing: Easing.in(Easing.quad) }, (fin) => { if (fin) runOnJS(done)(); }));
  }, [opening, reduce, pace, wake, fade, onOpened]);

  const size = Math.min(W * 0.64, 270, H * 0.34);
  const k = size / 200;
  const headX = HEAD.x * k;
  const headY = HEAD.y * k;
  const halo = size * 0.62;

  const root = useAnimatedStyle(() => ({ opacity: fade.value }));
  const inhale = useAnimatedStyle(() => { const c = breath.value; return { opacity: (1 - wake.value) * Math.max(0, Math.sin(c * Math.PI * 2)) }; });
  const exhale = useAnimatedStyle(() => { const c = breath.value; return { opacity: (1 - wake.value) * Math.max(0, -Math.sin(c * Math.PI * 2)) }; });
  const mandala = useAnimatedStyle(() => ({ opacity: 0.35 + 0.15 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)) + 0.5 * wake.value, transform: [{ rotate: `${-clock.value * 720}deg` }, { scale: 1 + 0.6 * wake.value }] }));
  const mandala2 = useAnimatedStyle(() => ({ opacity: 0.3 + 0.5 * wake.value, transform: [{ rotate: `${clock.value * 1080}deg` }, { scale: 1 + 1.1 * wake.value }] }));
  const pool = useAnimatedStyle(() => ({ opacity: 0.35 + 0.2 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)) + 0.45 * wake.value, transform: [{ scaleX: 1 + 0.5 * wake.value }] }));
  const dawn = useAnimatedStyle(() => ({ opacity: wake.value }));
  const haloA = useAnimatedStyle(() => ({ opacity: 0.55 + 0.25 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)) + 0.2 * wake.value, transform: [{ scale: 0.92 + 0.12 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)) + 9 * wake.value * wake.value }] }));
  const raysA = useAnimatedStyle(() => ({ opacity: 0.18 + 0.1 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)) + 0.72 * wake.value, transform: [{ rotate: `${clock.value * 360 + wake.value * 70}deg` }, { scale: 1 + 2.2 * wake.value }] }));
  const figure = useAnimatedStyle(() => ({ transform: [{ translateY: -6 * wake.value * k }, { scale: 1 + 0.018 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)) + 0.04 * wake.value }] }));
  const gilt = useAnimatedStyle(() => ({ opacity: Math.min(1, wake.value * 1.6) }));
  const lotus = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 + 0.25 * wake.value }, { scaleY: 1 + 0.35 * wake.value }] }));
  const flash = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(wake.value - 0.78) / 0.22) * 0.9 }));
  const ui = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, wake.value * 2.5) }));
  const ringA = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - ring.value), transform: [{ scale: 1 + 0.45 * ring.value }] }));

  const at = useNow();
  const min = minOf(at);
  const day = dayKey(at);
  const hello = name ? `${greet(Math.floor(min / 60))}, ${name}.` : 'Welcome back.';
  const line = LINES[Number(day.slice(8, 10)) % LINES.length]!;

  return (
    <Animated.View testID={opening ? 'lock-opening' : 'lock-screen'} pointerEvents={opening ? 'none' : 'auto'} style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#0d0b24' }, root]}>
      {/* Night sky, then dawn laid over it as the awakening plays. */}
      <Sky id="night" stops={['#0d0b24', '#231a52', '#4a2a6b', '#8a4a6a']} />
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, dawn]}>
        <Sky id="dawn" stops={['#ffb36b', '#ffd38a', '#ffe9b8', '#fff6dc']} />
      </Animated.View>
      {reduce ? null : STARS.map((s, i) => <Star key={i} x={s.x * W} y={s.y * H} size={s.s} phase={s.p} clock={clock} wake={wake} />)}
      <Hills W={W} H={H} wake={wake} />
      {reduce ? null : MOTES.map((m, i) => <Mote key={i} x={m.x * W} size={m.s} ms={m.ms} phase={m.p} clock={clock} H={H} />)}

      <View style={{ flex: 1, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20, paddingHorizontal: 28, alignItems: 'center' }}>
        <Animated.View style={[{ alignItems: 'center' }, ui]} accessible accessibilityLabel={`${formatTime(min)}, ${formatDay(day, 'long')}`}>
          <T size={15} lh={20} w={600} color={SOFT}>{formatDay(day, 'long')}</T>
          <T size={60} lh={64} w={800} title em={-0.03} color={CREAM}>{formatTime(min).replace(/ (am|pm)$/, '')}</T>
        </Animated.View>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' }}>
          <View style={{ width: size, height: size * 1.12 }} accessible accessibilityRole="image" accessibilityLabel="A figure meditating on a lotus">
            {/* Rays and halo sit behind the head. */}
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: headX - size, top: headY - size, width: size * 2, height: size * 2 }, raysA]}>
              <Rays size={size * 2} />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: headX - size * 0.62, top: headY - size * 0.62, width: size * 1.24, height: size * 1.24 }, mandala2]}>
              <Mandala size={size * 1.24} petals={24} dots />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: headX - size * 0.42, top: headY - size * 0.42, width: size * 0.84, height: size * 0.84 }, mandala]}>
              <Mandala size={size * 0.84} petals={12} />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: headX - halo, top: headY - halo, width: halo * 2, height: halo * 2 }, haloA]}>
              <Glow size={halo * 2} />
            </Animated.View>
            {reduce ? null : [0, 1, 2].map((r) => <Ripple key={r} n={r} x={headX} y={headY} size={size} wake={wake} />)}
            {reduce ? null : SPARKS.map((a, i) => <Spark key={i} angle={a} i={i} x={headX} y={headY} reach={Math.max(W, H) * 0.6} wake={wake} />)}
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -size * 0.15, top: size * 1.02, width: size * 1.3, height: size * 0.16 }, pool]}>
              <Pool w={size * 1.3} h={size * 0.16} />
            </Animated.View>
            <Animated.View style={[{ position: 'absolute', left: -size * 0.1, top: size * 0.66, width: size * 1.2, height: size * 0.42 }, lotus]}>
              <Lotus w={size * 1.2} h={size * 0.42} row="back" />
            </Animated.View>
            <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: size, height: size * 1.05 }, figure]}>
              <Figure size={size} fill="#140f33" rim={GOLD} />
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, gilt]}>
                <Figure size={size} fill="#ffd27a" rim="#fff3c4" />
              </Animated.View>
            </Animated.View>
            <Animated.View style={[{ position: 'absolute', left: -size * 0.05, top: size * 0.86, width: size * 1.1, height: size * 0.26 }, lotus]}>
              <Lotus w={size * 1.1} h={size * 0.26} row="front" />
            </Animated.View>
          </View>
          <Animated.View style={[{ alignItems: 'center', gap: 6, marginTop: 18 }, ui]}>
            <T size={20} lh={26} w={700} color={CREAM} center>{hello}</T>
            <T size={15} lh={21} color={SOFT} center>{line}</T>
            {reduce ? null : (
              <View style={{ height: 24, alignSelf: 'stretch', marginTop: 6 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                <Animated.View style={[{ position: 'absolute', left: 0, right: 0, alignItems: 'center' }, inhale]}><T size={15} lh={22} w={700} color={GOLD}>Breathe in</T></Animated.View>
                <Animated.View style={[{ position: 'absolute', left: 0, right: 0, alignItems: 'center' }, exhale]}><T size={15} lh={22} w={700} color={GOLD}>Breathe out</T></Animated.View>
              </View>
            )}
          </Animated.View>
        </View>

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

      {/* The moment of light: a warm white wash at the peak. */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#fff4d6' }, flash]} />
    </Animated.View>
  );
}

function Sky({ id, stops }: { id: string; stops: [string, string, string, string] }) {
  return (
    <Svg style={{ position: 'absolute', top: 0, left: 0 }} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
      <Defs>
        <LinearGradient id={`sky-${id}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={stops[0]} />
          <Stop offset="0.45" stopColor={stops[1]} />
          <Stop offset="0.75" stopColor={stops[2]} />
          <Stop offset="1" stopColor={stops[3]} />
        </LinearGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#sky-${id})`} />
    </Svg>
  );
}

function Hills({ W, H, wake }: { W: number; H: number; wake: SharedValue<number> }) {
  const h = H * 0.26;
  const far = `M0 ${h * 0.45} C ${W * 0.18} ${h * 0.12}, ${W * 0.3} ${h * 0.3}, ${W * 0.46} ${h * 0.2} S ${W * 0.78} ${h * 0.05}, ${W} ${h * 0.32} V ${h} H 0 Z`;
  const near = `M0 ${h * 0.72} C ${W * 0.22} ${h * 0.5}, ${W * 0.4} ${h * 0.66}, ${W * 0.6} ${h * 0.58} S ${W * 0.9} ${h * 0.5}, ${W} ${h * 0.62} V ${h} H 0 Z`;
  const day = useAnimatedStyle(() => ({ opacity: wake.value }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h }}>
      <Svg width={W} height={h}><Path d={far} fill="#2b1f55" opacity={0.85} /><Path d={near} fill="#160f33" /></Svg>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, day]}>
        <Svg width={W} height={h}><Path d={far} fill="#e8a56a" opacity={0.85} /><Path d={near} fill="#c97a4e" /></Svg>
      </Animated.View>
    </View>
  );
}

function Rays({ size }: { size: number }) {
  const c = size / 2;
  const len = c;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id="ray" cx={c} cy={c} r={len} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#fff2c2" stopOpacity="0.9" />
          <Stop offset="0.5" stopColor="#ffcf6b" stopOpacity="0.35" />
          <Stop offset="1" stopColor="#ffcf6b" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <G>
        {Array.from({ length: RAYS }, (_, i) => {
          const a = (i / RAYS) * Math.PI * 2;
          const w = (i % 2 ? 0.05 : 0.09);
          const x1 = c + Math.cos(a - w) * len, y1 = c + Math.sin(a - w) * len;
          const x2 = c + Math.cos(a + w) * len, y2 = c + Math.sin(a + w) * len;
          return <Path key={i} d={`M${c} ${c} L${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} Z`} fill="url(#ray)" />;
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
          <Stop offset="0" stopColor="#fff6d6" stopOpacity="1" />
          <Stop offset="0.28" stopColor="#ffe08a" stopOpacity="0.85" />
          <Stop offset="0.6" stopColor="#ffb85c" stopOpacity="0.32" />
          <Stop offset="1" stopColor="#ff9a4d" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx={c} cy={c} r={c} fill="url(#halo)" />
      <Circle cx={c} cy={c} r={c * 0.34} fill="none" stroke="#fff3c4" strokeWidth={1.5} opacity={0.7} />
    </Svg>
  );
}

function Figure({ size, fill, rim }: { size: number; fill: string; rim: string }) {
  return (
    <Svg width={size} height={size * 1.05} viewBox="0 0 200 210">
      <Path d={LEGS} fill={fill} stroke={rim} strokeWidth={1.6} strokeOpacity={0.7} />
      <Path d={BODY} fill={fill} stroke={rim} strokeWidth={1.6} strokeOpacity={0.7} />
      <Path d={ROBE} fill="none" stroke={rim} strokeWidth={1.4} strokeOpacity={0.45} strokeLinecap="round" />
      {/* Hands resting in the lap, thumbs touching. */}
      <Ellipse cx={100} cy={152} rx={22} ry={8} fill={fill} stroke={rim} strokeWidth={1.4} strokeOpacity={0.8} />
      <Ellipse cx={78} cy={52} rx={4.5} ry={11} fill={fill} stroke={rim} strokeWidth={1.2} strokeOpacity={0.6} />
      <Ellipse cx={122} cy={52} rx={4.5} ry={11} fill={fill} stroke={rim} strokeWidth={1.2} strokeOpacity={0.6} />
      <Circle cx={HEAD.x} cy={HEAD.y} r={21} fill={fill} stroke={rim} strokeWidth={1.6} strokeOpacity={0.8} />
      <Circle cx={HEAD.x} cy={27} r={9} fill={fill} stroke={rim} strokeWidth={1.4} strokeOpacity={0.8} />
      {/* Closed eyes and a quiet smile. */}
      <Path d="M90 51 Q94 54 98 51 M102 51 Q106 54 110 51" stroke={rim} strokeWidth={1.4} strokeLinecap="round" fill="none" opacity={0.85} />
      <Path d="M96 61 Q100 63.500 104 61" stroke={rim} strokeWidth={1.2} strokeLinecap="round" fill="none" opacity={0.7} />
      <Circle cx={100} cy={42} r={1.6} fill={rim} opacity={0.9} />
    </Svg>
  );
}

function Lotus({ w, h, row }: { w: number; h: number; row: 'back' | 'front' }) {
  // A petal is a pointed oval standing on its base, tilted out from the centre.
  const petal = (bx: number, tilt: number, len: number, wid: number, col: string, key: string) => (
    <Path key={key} d={`M0 0 C ${-wid} ${-len * 0.28}, ${-wid * 0.78} ${-len * 0.82}, 0 ${-len} C ${wid * 0.78} ${-len * 0.82}, ${wid} ${-len * 0.28}, 0 0 Z`}
      transform={`translate(${bx.toFixed(1)} ${h.toFixed(1)}) rotate(${tilt})`} fill={col} stroke="#ffe3ec" strokeWidth={1.2} strokeOpacity={0.7} />
  );
  const mid = w / 2;
  if (row === 'back') {
    const tilts = [-78, -58, -36, -14, 14, 36, 58, 78];
    return (
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id="petalBack" x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor="#b03a63" /><Stop offset="1" stopColor="#f08aa6" /></LinearGradient>
        </Defs>
        {tilts.map((t, i) => petal(mid + t * w * 0.0016, t, h * 0.98, w * 0.075, 'url(#petalBack)', `b${i}`))}
      </Svg>
    );
  }
  const tilts = [-70, -46, -22, 0, 22, 46, 70];
  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id="petalFront" x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor="#e0668a" /><Stop offset="1" stopColor="#ffd0dc" /></LinearGradient>
      </Defs>
      {tilts.map((t, i) => petal(mid + t * w * 0.0042, t * 0.9, h * 0.92, w * 0.07, 'url(#petalFront)', `f${i}`))}
    </Svg>
  );
}

function Mandala({ size, petals, dots = false }: { size: number; petals: number; dots?: boolean }) {
  const c = size / 2;
  const r = c * 0.92;
  const leaf = (a: number, k: number) => {
    const len = r * (dots ? 0.24 : 0.42);
    const base = r - len;
    const x = c + Math.cos(a) * base, y = c + Math.sin(a) * base;
    const tx = c + Math.cos(a) * r, ty = c + Math.sin(a) * r;
    const nx = -Math.sin(a) * len * 0.32, ny = Math.cos(a) * len * 0.32;
    const mx = (x + tx) / 2, my = (y + ty) / 2;
    return <Path key={k} d={`M${x.toFixed(1)} ${y.toFixed(1)} Q${(mx + nx).toFixed(1)} ${(my + ny).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)} Q${(mx - nx).toFixed(1)} ${(my - ny).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)} Z`} fill="none" stroke="#ffdf9a" strokeWidth={1.1} opacity={0.8} />;
  };
  return (
    <Svg width={size} height={size}>
      <Circle cx={c} cy={c} r={r} fill="none" stroke="#ffdf9a" strokeWidth={0.9} opacity={0.5} />
      <Circle cx={c} cy={c} r={r * (dots ? 0.74 : 0.56)} fill="none" stroke="#ffdf9a" strokeWidth={0.8} opacity={0.4} />
      {Array.from({ length: petals }, (_, k) => leaf((k / petals) * Math.PI * 2, k))}
      {dots ? Array.from({ length: petals * 2 }, (_, k) => { const a = (k / (petals * 2)) * Math.PI * 2; return <Circle key={`d${k}`} cx={c + Math.cos(a) * r * 0.74} cy={c + Math.sin(a) * r * 0.74} r={1.6} fill="#ffe7b0" opacity={0.8} />; }) : null}
    </Svg>
  );
}

function Pool({ w, h }: { w: number; h: number }) {
  return (
    <Svg width={w} height={h}>
      <Defs>
        <RadialGradient id="pool" cx={w / 2} cy={h / 2} r={w / 2} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#ffd98a" stopOpacity="0.75" />
          <Stop offset="0.5" stopColor="#ff9f6b" stopOpacity="0.25" />
          <Stop offset="1" stopColor="#ff9f6b" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill="url(#pool)" />
    </Svg>
  );
}

function Ripple({ n, x, y, size, wake }: { n: number; x: number; y: number; size: number; wake: SharedValue<number> }) {
  const r = size * 0.3;
  const style = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (wake.value - n * 0.12) / 0.6));
    return { opacity: t > 0 ? (1 - t) * 0.9 : 0, transform: [{ scale: 0.4 + t * 6 }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: r, borderWidth: 2, borderColor: '#fff0c2' }, style]} />;
}

function Spark({ angle, i, x, y, reach, wake }: { angle: number; i: number; x: number; y: number; reach: number; wake: SharedValue<number> }) {
  const d = 2.5 + (i % 3);
  const far = reach * (0.55 + (i % 5) * 0.1);
  const style = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (wake.value - 0.12) / 0.7));
    const e = 1 - (1 - t) * (1 - t);
    return { opacity: t > 0 ? (1 - t) : 0, transform: [{ translateX: Math.cos(angle) * far * e }, { translateY: Math.sin(angle) * far * e }, { scale: 1 + t }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - d / 2, top: y - d / 2, width: d, height: d, borderRadius: d, backgroundColor: i % 3 ? '#fff2c2' : '#ffb35c' }, style]} />;
}

function Star({ x, y, size, phase, clock, wake }: { x: number; y: number; size: number; phase: number; clock: SharedValue<number>; wake: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock.value * 260 + phase))) * (1 - wake.value) }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size / 2, backgroundColor: '#fff8dc' }, style]} />;
}

function Mote({ x, size, ms, phase, clock, H }: { x: number; size: number; ms: number; phase: number; clock: SharedValue<number>; H: number }) {
  const style = useAnimatedStyle(() => {
    const p = ((clock.value * 120000) / ms + phase) % 1;
    return { opacity: (p < 0.2 ? p / 0.2 : 1 - p) * 0.75, transform: [{ translateY: -p * H * 0.7 }, { translateX: Math.sin(p * 6.28 * 2 + phase * 6) * 10 }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, bottom: H * 0.12, width: size, height: size, borderRadius: size, backgroundColor: GOLD }, style]} />;
}
