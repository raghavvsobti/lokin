import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { LOCK_LOOKS, LOCK_SPEEDS, type LockLook, type LockSpeed } from '@/lib/settings';

export { LOCK_LOOKS, LOCK_SPEEDS, type LockLook, type LockSpeed };
export const SPEED_NAMES: Record<LockSpeed, string> = { fast: 'Fast', normal: 'Normal', slow: 'Slow' };
/** What each speed does to the length of the unlock animation, whatever the look. Awakening: about 1, 2 and 3 seconds. */
export const PACE: Record<LockSpeed, number> = { fast: 0.5, normal: 1, slow: 1.6 };
export const LOOK_NAMES: Record<LockLook, string> = { bodhi: 'Awakening', auto: 'Time of day', night: 'Night temple', sunrise: 'Sunrise', gold: 'Gold in the dark', classic: 'Old one' };
export type Scene = 'night' | 'dawn' | 'dusk' | 'gold';

/** The scene on screen for a chosen look at an hour of the day. */
export function sceneAt(look: LockLook, hour: number): Scene {
  if (look === 'night' || look === 'gold') return look;
  if (look === 'sunrise') return 'dawn';
  // The old cover and the awakening draw themselves. Night is the nearest scene for anything that still asks.
  if (look === 'classic' || look === 'bodhi') return 'night';
  return hour >= 5 && hour < 10 ? 'dawn' : hour >= 10 && hour < 17 ? 'gold' : hour >= 17 && hour < 20 ? 'dusk' : 'night';
}

/** Where the statue stands on the screen, for the scene to build around. */
export type Stage = { W: number; H: number; cx: number; headY: number; groundY: number; size: number };
type Live = { clock: SharedValue<number>; breath: SharedValue<number>; wake: SharedValue<number>; still: boolean };

const FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;
const rnd = (i: number, n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
const STARS = Array.from({ length: 45 }, (_, i) => ({ x: rnd(i, 1), y: rnd(i, 2) * 0.5, s: 1 + rnd(i, 3) * 2 }));

/** A third of the stars, twinkling together: one moving view for the set, not one for each star. */
function Twinkle({ set, W, H, clock, wake }: { set: number; W: number; H: number; clock: SharedValue<number>; wake: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ opacity: (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock.value * (220 + set * 45) + set * 2.1))) * (1 - wake.value) }));
  return (
    <Animated.View pointerEvents="none" style={[FILL, style]}>
      {STARS.filter((_, i) => i % 3 === set).map((s, i) => <View key={i} style={{ position: 'absolute', left: s.x * W, top: s.y * H, width: s.s, height: s.s, borderRadius: s.s / 2, backgroundColor: '#fdf6e0' }} />)}
    </Animated.View>
  );
}

/** A speck that drifts up and sways: dust in a beam, a spark off a lamp. */
function Drift({ x, y, rise, size, ms, phase, color, clock }: { x: number; y: number; rise: number; size: number; ms: number; phase: number; color: string; clock: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const p = ((clock.value * 120000) / ms + phase) % 1;
    return { opacity: Math.sin(p * Math.PI) * 0.8, transform: [{ translateY: -p * rise }, { translateX: Math.sin(p * 12.56 + phase * 6) * 9 }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, top: y, width: size, height: size, borderRadius: size, backgroundColor: color }, style]} />;
}

/** An oil lamp: a clay bowl and a flame that flickers. */
function Diya({ x, y, s, i, clock }: { x: number; y: number; s: number; i: number; clock: SharedValue<number> }) {
  const flame = useAnimatedStyle(() => {
    const t = clock.value * 2400 + i * 1.7;
    const f = 0.5 + 0.5 * Math.sin(t * 3.1) * Math.sin(t * 1.3 + i);
    return { opacity: 0.85 + 0.15 * f, transform: [{ scaleY: 0.9 + 0.22 * f }, { scaleX: 0.95 + 0.1 * (1 - f) }, { rotate: `${Math.sin(t * 2.2) * 5}deg` }] };
  });
  const glow = useAnimatedStyle(() => { const t = clock.value * 2400 + i * 1.7; return { opacity: 0.55 + 0.25 * Math.sin(t * 3.1) * Math.sin(t * 1.3 + i) }; });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: x - s * 2, top: y - s * 3.4, width: s * 4, height: s * 4 }}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, glow]}>
        <Svg width={s * 4} height={s * 4}>
          <Defs><RadialGradient id={`dg${i}`} cx="0.5" cy="0.6" r="0.5"><Stop offset="0" stopColor="#ffd27a" stopOpacity="0.85" /><Stop offset="0.4" stopColor="#ff9a3c" stopOpacity="0.3" /><Stop offset="1" stopColor="#ff9a3c" stopOpacity="0" /></RadialGradient></Defs>
          <Circle cx={s * 2} cy={s * 2.4} r={s * 2} fill={`url(#dg${i})`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: s * 1.5, top: s * 1.35, width: s, height: s * 1.7, transformOrigin: 'bottom' }, flame]}>
        <Svg width={s} height={s * 1.7} viewBox="0 0 10 17">
          <Path d="M5 0 C8 5 10 9 10 12 C10 15 8 17 5 17 C2 17 0 15 0 12 C0 9 2 5 5 0 Z" fill="#ffb347" />
          <Path d="M5 5 C7 9 8 11 8 13 C8 15 6.500 16.500 5 16.500 C3.500 16.500 2 15 2 13 C2 11 3 9 5 5 Z" fill="#fff3c4" />
        </Svg>
      </Animated.View>
      <Svg style={{ position: 'absolute', left: s * 0.9, top: s * 2.85 }} width={s * 2.2} height={s * 0.9} viewBox="0 0 22 9">
        <Path d="M0 1 C3 9 19 9 22 1 C16 3 6 3 0 1 Z" fill="#7a3d1e" />
        <Path d="M0 1 C6 3 16 3 22 1" stroke="#c8793f" strokeWidth={1} fill="none" />
      </Svg>
    </View>
  );
}

/** A thread of incense smoke that climbs and thins out. */
function Smoke({ x, y, h, i, clock }: { x: number; y: number; h: number; i: number; clock: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const p = (clock.value * 14 + i * 0.5) % 1;
    return { opacity: Math.sin(p * Math.PI) * 0.5, transform: [{ translateY: -p * h * 0.35 }, { translateX: Math.sin(p * 6.28) * 6 }, { scaleX: 1 + p * 0.5 }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x - 20, top: y - h, width: 40, height: h }, style]}>
      <Svg width={40} height={h} viewBox="0 0 40 100" preserveAspectRatio="none">
        <Defs><LinearGradient id={`sm${i}`} x1="0" y1="1" x2="0" y2="0"><Stop offset="0" stopColor="#d9d2f0" stopOpacity="0.7" /><Stop offset="1" stopColor="#d9d2f0" stopOpacity="0" /></LinearGradient></Defs>
        <Path d="M20 100 C10 84 30 72 20 56 C10 40 30 28 20 0" stroke={`url(#sm${i})`} strokeWidth={3.5} fill="none" strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}


/** A temple court at night: moon, stars, stone steps, oil lamps and incense. */
function Night({ W, H, cx, groundY, size, clock, wake, still }: Stage & Live) {
  const moon = { x: W * 0.86, y: Math.max(H * 0.085, 58), r: Math.min(W * 0.06, 26) };
  const nw = Math.min(size * 0.6, W * 0.47);
  const edge = W / 2 - 24;
  const lamps = [-0.56, -0.3, 0.3, 0.56].map((k, i) => ({ x: cx + Math.sign(k) * Math.min(Math.abs(k) * size, edge), y: groundY + (Math.abs(k) > 0.5 ? 42 : 48), s: Math.abs(k) > 0.5 ? 10 : 11.5, i }));
  return (
    <View pointerEvents="none" style={FILL}>
      <Svg width={W} height={H}>
        <Defs>
          <LinearGradient id="n-sky" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#05050f" /><Stop offset="0.4" stopColor="#12102f" /><Stop offset="0.75" stopColor="#251a47" /><Stop offset="1" stopColor="#120d24" /></LinearGradient>
          <RadialGradient id="n-moonglow" cx={moon.x} cy={moon.y} r={moon.r * 5} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#cfd8ff" stopOpacity="0.5" /><Stop offset="0.3" stopColor="#8f9be0" stopOpacity="0.16" /><Stop offset="1" stopColor="#8f9be0" stopOpacity="0" /></RadialGradient>
          <RadialGradient id="n-moon" cx="0.38" cy="0.36" r="0.75"><Stop offset="0" stopColor="#ffffff" /><Stop offset="0.6" stopColor="#dfe5ff" /><Stop offset="1" stopColor="#aab3e0" /></RadialGradient>
          <LinearGradient id="n-stone" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#1b1638" /><Stop offset="1" stopColor="#2c2046" /></LinearGradient>
          <RadialGradient id="n-warm" cx={cx} cy={groundY} r={size * 1.25} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#ffb45a" stopOpacity="0.42" /><Stop offset="0.5" stopColor="#ff8a3c" stopOpacity="0.12" /><Stop offset="1" stopColor="#ff8a3c" stopOpacity="0" /></RadialGradient>
          <LinearGradient id="n-floor" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#241a36" /><Stop offset="0.3" stopColor="#130d22" /><Stop offset="1" stopColor="#07050f" /></LinearGradient>
          <LinearGradient id="n-step" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#6a4e5e" /><Stop offset="0.25" stopColor="#3a2a44" /><Stop offset="1" stopColor="#1a1228" /></LinearGradient>
        </Defs>
        <Rect width={W} height={H} fill="url(#n-sky)" />
        <Circle cx={moon.x} cy={moon.y} r={moon.r * 5} fill="url(#n-moonglow)" />
        <Circle cx={moon.x} cy={moon.y} r={moon.r} fill="url(#n-moon)" />
        <Circle cx={moon.x - moon.r * 0.3} cy={moon.y - moon.r * 0.2} r={moon.r * 0.16} fill="#b9c2ea" opacity={0.5} />
        <Circle cx={moon.x + moon.r * 0.25} cy={moon.y + moon.r * 0.3} r={moon.r * 0.22} fill="#b9c2ea" opacity={0.4} />
        <Circle cx={moon.x + moon.r * 0.1} cy={moon.y - moon.r * 0.45} r={moon.r * 0.1} fill="#b9c2ea" opacity={0.4} />
        <Rect x={0} y={groundY} width={W} height={H - groundY} fill="url(#n-floor)" />
        <Rect x={cx - nw - 10} y={groundY - 4} width={nw * 2 + 20} height={22} rx={5} fill="url(#n-step)" />
        <Rect x={0} y={groundY + 18} width={W} height={34} fill="url(#n-step)" opacity={0.8} />
        <Rect x={0} y={groundY + 18} width={W} height={1.5} fill="#ffcf8a" opacity={0.25} />
        <Rect width={W} height={H} fill="url(#n-warm)" />
      </Svg>
      {still ? null : [0, 1, 2].map((set) => <Twinkle key={set} set={set} W={W} H={H} clock={clock} wake={wake} />)}
      {still ? null : [-1, 1].map((k, i) => <Smoke key={i} x={cx + k * Math.min(size * 0.52, edge)} y={groundY - 2} h={size * 0.7} i={i} clock={clock} />)}
      {lamps.map((l) => <Diya key={l.i} {...l} clock={clock} />)}
      {still ? null : Array.from({ length: 8 }, (_, i) => <Drift key={i} x={cx + (rnd(i, 7) - 0.5) * size * 1.8} y={groundY} rise={size * 0.9} size={2 + (i % 2)} ms={6000 + i * 900} phase={rnd(i, 9)} color="#ffcf8a" clock={clock} />)}
    </View>
  );
}

const ridge = (W: number, base: number, amp: number, seed: number, peaks: number) => {
  let d = `M0 ${base.toFixed(1)}`;
  for (let i = 0; i <= peaks; i++) {
    const x = (i / peaks) * W;
    const y = base - amp * (0.25 + 0.75 * rnd(i, seed)) * (i % 2 ? 1 : 0.45);
    const px = ((i - 0.5) / peaks) * W;
    d += ` Q${px.toFixed(1)} ${(y + amp * 0.12).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
};

function Mist({ y, w, h, ms, phase, W, clock }: { y: number; w: number; h: number; ms: number; phase: number; W: number; clock: SharedValue<number> }) {
  const style = useAnimatedStyle(() => { const p = ((clock.value * 120000) / ms + phase) % 1; return { transform: [{ translateX: -w + p * (W + w) }], opacity: 0.25 + 0.5 * Math.sin(p * Math.PI) }; });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: y, width: w, height: h }, style]}>
      <Svg width={w} height={h}><Defs><RadialGradient id="mist" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#fff6e6" stopOpacity="0.8" /><Stop offset="1" stopColor="#fff6e6" stopOpacity="0" /></RadialGradient></Defs><Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill="url(#mist)" /></Svg>
    </Animated.View>
  );
}

function Bird({ y, s, ms, phase, W, clock }: { y: number; s: number; ms: number; phase: number; W: number; clock: SharedValue<number> }) {
  const style = useAnimatedStyle(() => { const p = ((clock.value * 120000) / ms + phase) % 1; return { transform: [{ translateX: -20 + p * (W + 40) }, { translateY: Math.sin(p * 9) * 8 }, { scaleY: 0.6 + 0.4 * Math.sin(clock.value * 9000 + phase * 9) }] }; });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: y }, style]}><Svg width={s * 2} height={s} viewBox="0 0 20 10"><Path d="M0 3 Q5 0 10 6 Q15 0 20 3" stroke="#3a2238" strokeWidth={1.8} fill="none" strokeLinecap="round" /></Svg></Animated.View>;
}

const SKIES = {
  dawn: { sky: ['#31508f', '#e39aa0', '#ffc27a', '#ffe9b4'], sun: '#fff7d6', far: ['#b98fb0', '#96688f', '#6e4570', '#3f2748'], rock: '#22131f', haze: '#ffd9a8' },
  dusk: { sky: ['#15123c', '#5a2a6a', '#d8584f', '#ffb066'], sun: '#ffe2a0', far: ['#8a4a78', '#64305f', '#431f4a', '#261332'], rock: '#140a18', haze: '#ff9a6a' },
} as const;

/** Mountains with the sun coming up (or going down) right behind the head. */
function Sun({ W, H, cx, headY, groundY, size, clock, breath, still, tone }: Stage & Live & { tone: 'dawn' | 'dusk' }) {
  const c = SKIES[tone];
  const r = size * 0.4;
  const horizon = groundY - size * 0.18;
  const glow = useAnimatedStyle(() => ({ opacity: 0.8 + 0.2 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)), transform: [{ scale: 1 + 0.04 * (0.5 - 0.5 * Math.cos(breath.value * Math.PI * 2)) }] }));
  const R = size * 1.5;
  const rock = `M0 ${groundY + 18} C${W * 0.12} ${groundY + 2} ${cx - size * 0.6} ${groundY + 10} ${cx - size * 0.5} ${groundY - 6} L${cx + size * 0.5} ${groundY - 6} C${cx + size * 0.62} ${groundY + 12} ${W * 0.9} ${groundY - 2} ${W} ${groundY + 22} L${W} ${H} L0 ${H} Z`;
  return (
    <View pointerEvents="none" style={FILL}>
      <Svg width={W} height={H}>
        <Defs><LinearGradient id="s-sky" x1="0" y1="0" x2="0" y2={horizon / H}><Stop offset="0" stopColor={c.sky[0]} /><Stop offset="0.5" stopColor={c.sky[1]} /><Stop offset="0.82" stopColor={c.sky[2]} /><Stop offset="1" stopColor={c.sky[3]} /></LinearGradient></Defs>
        <Rect width={W} height={H} fill="url(#s-sky)" />
      </Svg>
      <Animated.View style={[{ position: 'absolute', left: cx - R, top: headY - R, width: R * 2, height: R * 2 }, glow]}>
        <Svg width={R * 2} height={R * 2}>
          <Defs><RadialGradient id="s-glow" cx="0.5" cy="0.5" r="0.5"><Stop offset="0" stopColor="#ffffff" stopOpacity="1" /><Stop offset={String((r / R) * 0.98)} stopColor={c.sun} stopOpacity="1" /><Stop offset={String((r / R) * 1.12)} stopColor={c.sun} stopOpacity="0.55" /><Stop offset="0.6" stopColor={c.haze} stopOpacity="0.2" /><Stop offset="1" stopColor={c.haze} stopOpacity="0" /></RadialGradient></Defs>
          <Circle cx={R} cy={R} r={R} fill="url(#s-glow)" />
        </Svg>
      </Animated.View>
      <Svg width={W} height={H} style={FILL}>
        <Defs><LinearGradient id="s-haze" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={c.haze} stopOpacity="0" /><Stop offset="1" stopColor={c.haze} stopOpacity="0.55" /></LinearGradient></Defs>
        {c.far.map((col, i) => {
          const base = horizon + i * size * 0.07;
          return <Path key={i} d={`${ridge(W, base, size * (0.5 - i * 0.09), 11 + i * 7, 5 + i)} L${W} ${H} L0 ${H} Z`} fill={col} />;
        })}
        <Rect x={0} y={horizon - size * 0.3} width={W} height={size * 0.5} fill="url(#s-haze)" />
        <Path d={rock} fill={c.rock} />
        <Path d={rock} fill="none" stroke={c.sun} strokeOpacity={0.35} strokeWidth={1.5} />
      </Svg>
      {still ? null : [0, 1, 2].map((i) => <Mist key={i} y={horizon - size * 0.16 + i * size * 0.09} w={W * (0.9 + i * 0.2)} h={size * 0.2} ms={52000 + i * 17000} phase={i * 0.37} W={W} clock={clock} />)}
      {still ? null : [0, 1, 2].map((i) => <Bird key={i} y={headY - size * (0.55 - i * 0.12)} s={7 + i * 2} ms={38000 + i * 9000} phase={0.15 + i * 0.3} W={W} clock={clock} />)}
    </View>
  );
}

/** A museum at night: black room, one spotlight, dust in the beam, a polished floor. */
function Gold({ W, H, cx, headY, groundY, size, clock, still }: Stage & Live) {
  const topW = W * 0.1;
  const botW = size * 0.82;
  const beam = `M${cx - topW} 0 L${cx + topW} 0 L${cx + botW} ${groundY + 10} L${cx - botW} ${groundY + 10} Z`;
  return (
    <View pointerEvents="none" style={FILL}>
      <Svg width={W} height={H}>
        <Defs>
          <RadialGradient id="g-room" cx={cx} cy={headY + size * 0.3} r={Math.max(W, H) * 0.7} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#2a1c0c" /><Stop offset="0.45" stopColor="#120c06" /><Stop offset="1" stopColor="#030201" /></RadialGradient>
          <LinearGradient id="g-beam" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#fff2cc" stopOpacity="0.34" /><Stop offset="0.7" stopColor="#ffd98a" stopOpacity="0.1" /><Stop offset="1" stopColor="#ffd98a" stopOpacity="0.03" /></LinearGradient>
          <RadialGradient id="g-pool" cx={cx} cy={groundY + 16} r={size * 1.1} gradientUnits="userSpaceOnUse" gradientTransform={`translate(0 ${(groundY + 16) * 0.7}) scale(1 0.3)`}><Stop offset="0" stopColor="#ffe2a0" stopOpacity="0.6" /><Stop offset="0.6" stopColor="#c98a2e" stopOpacity="0.14" /><Stop offset="1" stopColor="#c98a2e" stopOpacity="0" /></RadialGradient>
          <LinearGradient id="g-plinth" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#3a2a16" /><Stop offset="0.12" stopColor="#1c140a" /><Stop offset="1" stopColor="#060402" /></LinearGradient>
          <RadialGradient id="g-halo" cx={cx} cy={headY} r={size * 0.5} gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor="#ffe9b0" stopOpacity="0.32" /><Stop offset="1" stopColor="#ffe9b0" stopOpacity="0" /></RadialGradient>
        </Defs>
        <Rect width={W} height={H} fill="url(#g-room)" />
        <Path d={beam} fill="url(#g-beam)" />
        <Circle cx={cx} cy={headY} r={size * 0.5} fill="url(#g-halo)" />
        <Circle cx={cx} cy={headY} r={size * 0.36} fill="none" stroke="#e3ab3f" strokeOpacity={0.35} strokeWidth={2} />
        <Circle cx={cx} cy={headY} r={size * 0.4} fill="none" stroke="#e3ab3f" strokeOpacity={0.16} strokeWidth={1} />
        <Rect x={0} y={groundY + 30} width={W} height={H} fill="#070503" />
        <Rect width={W} height={H} fill="url(#g-pool)" />
        <Rect x={cx - size * 0.62} y={groundY - 2} width={size * 1.24} height={H} fill="url(#g-plinth)" />
        <Rect x={cx - size * 0.66} y={groundY - 6} width={size * 1.32} height={10} rx={3} fill="#4a3518" />
        <Rect x={cx - size * 0.66} y={groundY - 6} width={size * 1.32} height={2} fill="#e3ab3f" opacity={0.6} />
      </Svg>
      {still ? null : Array.from({ length: 14 }, (_, i) => <Drift key={i} x={cx + (rnd(i, 3) - 0.5) * size * 1.1} y={groundY - rnd(i, 5) * size * 0.4} rise={size * 1.1} size={1.5 + (i % 3)} ms={9000 + i * 1100} phase={rnd(i, 6)} color="#fff0c4" clock={clock} />)}
    </View>
  );
}

export function SceneView({ scene, ...p }: Stage & Live & { scene: Scene }) {
  if (scene === 'night') return <Night {...p} />;
  if (scene === 'gold') return <Gold {...p} />;
  return <Sun {...p} tone={scene} />;
}
