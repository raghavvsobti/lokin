import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';

import type { Stage } from './scenes';

const rnd = (i: number, n: number) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
// A bodhi leaf: a heart with a long drip tip, hanging from its stalk at (0, 0).
const LEAF = 'M0 0 C-9 2 -13 12 -8 20 C-5 25 -2 27 0 36 C2 27 5 25 8 20 C13 12 9 2 0 0 Z';
/** Leaves light in rings, from the trunk outward. */
export const RINGS = 5;

type Leaf = { x: number; y: number; r: number; s: number; ring: number };

function leavesFor(W: number, cx: number, top: number, size: number): Leaf[] {
  const out: Leaf[] = [];
  const rx = Math.max(W * 0.62, size * 0.8);
  const ry = size * 0.5;
  for (let i = 0; i < 150 && out.length < 64; i++) {
    const a = Math.PI * (1.04 + 0.92 * rnd(i, 1));
    const d = 0.3 + 0.7 * Math.sqrt(rnd(i, 2));
    const x = cx + Math.cos(a) * rx * d;
    const y = top + ry + Math.sin(a) * ry * d * 0.95 + rnd(i, 5) * size * 0.16;
    // Keep the face and the halo clear.
    if (Math.hypot(x - cx, (y - (top + ry + size * 0.12)) * 1.1) < size * 0.3) continue;
    if (x < -20 || x > W + 20) continue;
    out.push({ x, y, r: (rnd(i, 3) - 0.5) * 50 + (x - cx) / rx * 22, s: 0.7 + rnd(i, 4) * 0.55, ring: Math.min(RINGS - 1, Math.floor(d * RINGS * 0.999)) });
  }
  return out;
}

function Ring({ leaves, ring, W, H, wake, from, to }: { leaves: Leaf[]; ring: number; W: number; H: number; wake: SharedValue<number>; from: number; to: number }) {
  const style = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (wake.value - from) / (to - from))) }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, opacity: 0 }, style]}>
      <Svg width={W} height={H}>
        <Defs><LinearGradient id={`lf${ring}`} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#fff3b8" /><Stop offset="1" stopColor="#f0a830" /></LinearGradient></Defs>
        {leaves.filter((l) => l.ring === ring).map((l, i) => (
          <G key={i} transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.r.toFixed(1)}) scale(${l.s.toFixed(2)})`}>
            <Path d={LEAF} fill={`url(#lf${ring})`} stroke="#fffbe0" strokeWidth={0.8} strokeOpacity={0.8} />
            <Path d="M0 3 L0 30" stroke="#b9791a" strokeOpacity={0.5} strokeWidth={0.8} />
          </G>
        ))}
      </Svg>
    </Animated.View>
  );
}

/**
 * The bodhi tree over the statue: a dark trunk and canopy while he sits, and leaves that catch
 * light ring by ring from the trunk outward once he wakes (`wake` from `from` to `to`).
 */
export function Tree({ W, H, cx, headY, groundY, size, wake, from, to, tint }: Stage & { wake: SharedValue<number>; from: number; to: number; tint: string }) {
  const top = headY - size * 0.86;
  const leaves = leavesFor(W, cx, top, size);
  const fork = headY - size * 0.22;
  const t = size * 0.085;
  const trunk = `M${cx - t * 1.5} ${groundY} C${cx - t} ${groundY - size * 0.4} ${cx - t * 0.8} ${fork + size * 0.3} ${cx - t * 0.7} ${fork} C${cx - t * 1.6} ${fork - size * 0.2} ${cx - size * 0.5} ${fork - size * 0.3} ${cx - size * 0.78} ${fork - size * 0.34} C${cx - size * 0.46} ${fork - size * 0.42} ${cx - t * 1.2} ${fork - size * 0.36} ${cx - t * 0.2} ${fork - size * 0.16} C${cx - t * 0.3} ${fork - size * 0.36} ${cx - t * 0.6} ${fork - size * 0.5} ${cx - t * 1.6} ${fork - size * 0.62} C${cx} ${fork - size * 0.56} ${cx + t * 0.5} ${fork - size * 0.4} ${cx + t * 0.3} ${fork - size * 0.16} C${cx + t * 1.3} ${fork - size * 0.36} ${cx + size * 0.46} ${fork - size * 0.44} ${cx + size * 0.8} ${fork - size * 0.38} C${cx + size * 0.5} ${fork - size * 0.28} ${cx + t * 1.6} ${fork - size * 0.2} ${cx + t * 0.7} ${fork} C${cx + t * 0.8} ${fork + size * 0.3} ${cx + t} ${groundY - size * 0.4} ${cx + t * 1.5} ${groundY} Z`;
  const span = (to - from) / (RINGS + 1);
  // The dark tree thins out as its leaves take the light, so no black branch is left on a bright sky.
  const dark = useAnimatedStyle(() => ({ opacity: 1 - 0.75 * Math.max(0, Math.min(1, (wake.value - from) / (to - from))) }));
  const lit = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, (wake.value - from) / (to - from))) * 0.3 }));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }}>
      <Animated.View style={dark}>
      <Svg width={W} height={H}>
        <Path d={trunk} fill={tint} />
        {leaves.map((l, i) => <Path key={i} d={LEAF} transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.r.toFixed(1)}) scale(${l.s.toFixed(2)})`} fill={tint} />)}
      </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, opacity: 0 }, lit]}>
        <Svg width={W} height={H}><Path d={trunk} fill="#8a5a1c" stroke="#ffe9a8" strokeWidth={1.5} /></Svg>
      </Animated.View>
      {Array.from({ length: RINGS }, (_, r) => <Ring key={r} leaves={leaves} ring={r} W={W} H={H} wake={wake} from={from + r * span} to={from + (r + 2) * span} />)}
    </View>
  );
}
