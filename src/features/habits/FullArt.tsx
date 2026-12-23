import { memo } from 'react';
import { View } from 'react-native';
import Animated, { type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { ASPHALT, cloudPath, crescentPath, EDGE, FULL_W, LIT, RAIN_LAP, skyLayers, type Dot, type Scene, type SkyLook } from './road-art';
import { useLive } from './roadParts';
import { useZone } from './useFront';

/*
 * The picture under the full road. The page scrolls over it, so it follows one rule: draw once. The sky
 * and the road are still pictures. What moves above them (clouds, stars, rain) is a few small views that
 * only slide or fade, which the phone does without drawing anything again.
 */

/** A tall picture is cut into pieces this high. A phone refuses to draw one very tall picture, and skips the pieces that are off screen. */
const TILE = 480;

export type FullArtProps = {
  width: number; height: number;
  /** The whole road, the bends already travelled, and the lane marks of each bend, as path data. */
  all: string; done: string; dashes: readonly string[];
  finish: { x: number; y: number };
  scene: Scene; look: SkyLook | null;
};
type Place = { /** Where the road starts on the page. */ top: SharedValue<number> };

const Tile = memo(function Tile({ i, h, width, height, all, done, dashes, finish, scene, look }: FullArtProps & { i: number; h: number }) {
  const y0 = i * TILE;
  const near = (y: number, r: number) => y + r > y0 && y - r < y0 + h;
  const { sun, moon } = scene;
  const id = `full-sky-${i}`;
  return (
    <Svg width={width} height={h} viewBox={`0 ${y0} ${width} ${h}`} style={{ position: 'absolute', left: 0, top: y0 }}>
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={height}>
          {scene.sky.map((s) => <Stop key={s.offset} offset={s.offset} stopColor={s.color} />)}
        </LinearGradient>
        {sun && near(sun.y, 60) ? <RadialGradient id="full-sun" cx="50%" cy="50%" r="50%"><Stop offset="0.3" stopColor="#fff3b0" stopOpacity={0.75} /><Stop offset="1" stopColor="#fff3b0" stopOpacity={0} /></RadialGradient> : null}
        {moon && near(moon.y, 50) ? <RadialGradient id="full-moon" cx="50%" cy="50%" r="50%"><Stop offset="0.2" stopColor="#fff8dc" stopOpacity={0.22} /><Stop offset="1" stopColor="#fff8dc" stopOpacity={0} /></RadialGradient> : null}
      </Defs>
      <Rect x={0} y={y0} width={width} height={h} fill={`url(#${id})`} />
      {sun && near(sun.y, 60) ? <><Circle cx={sun.x} cy={sun.y} r={sun.r * 2.4} fill="url(#full-sun)" /><Circle cx={sun.x} cy={sun.y} r={sun.r} fill="#fff6c9" /></> : null}
      {scene.stars.map((s, n) => (near(s.y, 3) ? <Circle key={n} cx={s.x} cy={s.y} r={s.r} fill="#fff8dc" opacity={0.85} /> : null))}
      {moon && near(moon.y, 50) ? <><Circle cx={moon.x} cy={moon.y} r={moon.r * 2.4} fill="url(#full-moon)" /><Path d={crescentPath(moon.x, moon.y, moon.r)} fill="#fff8dc" /></> : null}
      {look && look !== 'rain' ? skyLayers(look, width, height).map((l, n) => (l.t === 'path' ? <Path key={n} d={l.d} stroke={l.color} strokeOpacity={l.opacity} strokeWidth={l.width} strokeLinecap="round" fill="none" />
        : l.t === 'rect' && l.y < y0 + h && l.y + l.h > y0 ? <Rect key={n} x={l.x} y={l.y} width={l.w} height={l.h} fill={l.color} opacity={l.opacity} /> : null)) : null}
      {/* A soft shadow from three thin steps, so no blur is needed. Then a cream kerb and asphalt. */}
      {[14, 11, 8].map((w) => <Path key={w} d={all} stroke="#17140f" strokeOpacity={0.09} strokeWidth={FULL_W + w} strokeLinecap="round" fill="none" />)}
      <Path d={all} stroke={EDGE} strokeWidth={FULL_W + 5} strokeLinecap="round" fill="none" />
      <Path d={all} stroke={ASPHALT} strokeWidth={FULL_W} strokeLinecap="round" fill="none" />
      {/* The lit road is a touch wider than the asphalt. The same width leaves a dark hairline round it. */}
      {done ? <><Path d={done} stroke={LIT} strokeWidth={FULL_W + 1} strokeLinecap="round" fill="none" /><Path d={done} stroke="#ff9d3d" strokeWidth={4} strokeLinecap="round" fill="none" /></> : null}
      {dashes.map((d, n) => <Path key={n} d={d} stroke={EDGE} strokeOpacity={0.8} strokeWidth={2} strokeDasharray="4 9" strokeLinecap="round" fill="none" />)}
      {/* A chequered line across the end of the road. */}
      {near(finish.y, 12) ? (
        <G>
          <Rect x={finish.x - FULL_W / 2} y={finish.y - 4} width={FULL_W} height={8} fill={EDGE} />
          {Array.from({ length: 12 }, (_, n) => (n % 2 === Math.floor(n / 6) % 2 ? <Rect key={n} x={finish.x - FULL_W / 2 + (n % 6) * 4} y={finish.y - 4 + Math.floor(n / 6) * 4} width={4} height={4} fill="#17140f" /> : null))}
        </G>
      ) : null}
    </Svg>
  );
});

/* Loops are plain keyframes, so the phone runs them on its own and React never wakes up for them. */
const DRIFT = { from: { transform: [{ translateX: -7 }] }, to: { transform: [{ translateX: 7 }] } };
const TWINKLE = { from: { opacity: 0.1, transform: [{ scale: 0.7 }] }, to: { opacity: 1, transform: [{ scale: 1.25 }] } };
const SHOOT = {
  '0%': { opacity: 0, transform: [{ rotate: '152deg' }, { translateX: 0 }] },
  '90%': { opacity: 0, transform: [{ rotate: '152deg' }, { translateX: 0 }] },
  '92%': { opacity: 1, transform: [{ rotate: '152deg' }, { translateX: 14 }] },
  '100%': { opacity: 0, transform: [{ rotate: '152deg' }, { translateX: 96 }] },
};
const FALL = { from: { transform: [{ translateY: -RAIN_LAP }] }, to: { transform: [{ translateY: 0 }] } };

function Cloud({ c, i, moving }: { c: Scene['clouds'][number]; i: number; moving: boolean }) {
  const h = Math.ceil(c.w * 0.4);
  return (
    <Animated.View style={[{ position: 'absolute', left: c.x, top: c.y - h, width: c.w, height: h + 1 }, moving ? { animationName: DRIFT, animationDuration: `${8 + (i % 3) * 2.5}s`, animationIterationCount: 'infinite', animationDirection: i % 2 ? 'alternate' : 'alternate-reverse', animationTimingFunction: 'ease-in-out' } : null]}>
      <Svg width={c.w} height={h + 1}><Path d={cloudPath(0, h, c.w)} fill="#ffffff" opacity={0.85} /></Svg>
    </Animated.View>
  );
}

function Star({ s, i }: { s: Dot; i: number }) {
  const r = s.r + 0.7;
  return <Animated.View style={{ position: 'absolute', left: s.x - r, top: s.y - r, width: r * 2, height: r * 2, borderRadius: r, backgroundColor: '#fffdf0', animationName: TWINKLE, animationDuration: `${1.6 + (i % 4) * 0.5}s`, animationDelay: `${-i * 0.7}s`, animationIterationCount: 'infinite', animationDirection: 'alternate', animationTimingFunction: 'ease-in-out' }} />;
}

/** One lap of rain, drawn once and stacked. The stack slides down by a lap and starts over, with no visible seam. */
const RainLap = memo(function RainLap({ width, y }: { width: number; y: number }) {
  return (
    <Svg width={width} height={RAIN_LAP} style={{ position: 'absolute', left: 0, top: y }}>
      {skyLayers('rain', width, RAIN_LAP).map((l, i) => (l.t === 'line' ? <Line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={l.color} strokeOpacity={l.opacity} strokeWidth={l.width} strokeLinecap="round" /> : null))}
    </Svg>
  );
});

export const FullArt = memo(function FullArt({ top, ...p }: FullArtProps & Place) {
  const { width, height, scene, look, finish } = p;
  const free = useLive();
  const seen = useZone(top, 0, height);
  const dusk = useZone(top, scene.stars[0]?.y ?? height, height);
  const moving = free && seen;
  const night = free && dusk;
  const tiles = Math.ceil(height / TILE);
  const bright = [...scene.stars].sort((a, b) => b.r - a.r).slice(0, 6);
  return (
    <View style={{ width, height }}>
      {Array.from({ length: tiles }, (_, i) => <Tile key={i} {...p} i={i} h={Math.min(TILE, height - i * TILE)} />)}
      {look === 'city' ? null : scene.clouds.map((c, i) => <Cloud key={i} c={c} i={i} moving={moving} />)}
      {night ? bright.map((s, i) => <Star key={i} s={s} i={i} />) : null}
      {night && scene.moon ? <Animated.View style={{ position: 'absolute', left: width - 70, top: finish.y - 26, width: 26, height: 2, borderRadius: 1, backgroundColor: '#fffdf0', transformOrigin: 'left center', opacity: 0, animationName: SHOOT, animationDuration: '9s', animationDelay: '2s', animationIterationCount: 'infinite', animationTimingFunction: 'linear' }} /> : null}
      {look === 'rain' ? (
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width, height: height + RAIN_LAP }, moving ? { animationName: FALL, animationDuration: '1.1s', animationIterationCount: 'infinite', animationTimingFunction: 'linear' } : null]}>
          {Array.from({ length: Math.ceil(height / RAIN_LAP) + 1 }, (_, i) => <RainLap key={i} width={width} y={i * RAIN_LAP} />)}
        </Animated.View>
      ) : null}
    </View>
  );
});
