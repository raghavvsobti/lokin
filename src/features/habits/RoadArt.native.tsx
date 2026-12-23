import { BlurMask, Canvas, Circle, DashPathEffect, Group, Line, LinearGradient, Oval, Path, Rect, RoundedRect, vec } from '@shopify/react-native-skia';
import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { cancelAnimation, Easing, useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { useFocused } from '@/ui/focus';

import { ASPHALT, EDGE, FULL_W, LIT, RAIN_GAP, ROAD_W, skyLayers, type Dot, type RoadArtProps, type SkyLayer } from './road-art';

/** A star that breathes, each on its own beat. */
function Star({ s, i, t }: { s: Dot; i: number; t: SharedValue<number> }) {
  const o = useDerivedValue(() => 0.45 + 0.5 * (0.5 + 0.5 * Math.sin(t.value * Math.PI * 2 * (3 + (i % 4)) + i * 1.7)));
  return <Circle cx={s.x} cy={s.y} r={s.r} color="#fff8dc" opacity={o} />;
}

/** A cloud that drifts a little from side to side. */
function Cloud({ c, i, t }: { c: { x: number; y: number; w: number }; i: number; t: SharedValue<number> }) {
  const x = useDerivedValue(() => c.x + Math.sin(t.value * Math.PI * 2 + i * 2.1) * 5);
  return <Oval x={x} y={c.y - 6} width={c.w} height={12} color="#ffffff" opacity={0.78} />;
}

/**
 * The sky strip and the road, drawn with Skia and alive: stars breathe, clouds drift, the lane
 * marks ahead march forward, the travelled road glows, and a light runs along it to where the
 * traveler is. Everything holds still when the phone asks for less motion.
 */
/** A bought sky. Aurora ribbons breathe, rain falls and the city windows stay lit. Still when motion is reduced. */
function SkyLook({ layers, slow, fall }: { layers: SkyLayer[]; slow: SharedValue<number>; fall: SharedValue<number> }) {
  const breathe = useDerivedValue(() => 0.75 + 0.25 * Math.sin(slow.value * Math.PI * 2 * 14));
  const drop = useDerivedValue(() => [{ translateY: fall.value * RAIN_GAP }]);
  const rain = layers.filter((l) => l.t === 'line');
  const rest = layers.filter((l) => l.t !== 'line');
  return (
    <Group>
      <Group opacity={breathe}>
        {rest.map((l, i) => (l.t === 'path' ? <Path key={i} path={l.d} style="stroke" strokeWidth={l.width} strokeCap="round" color={l.color} opacity={l.opacity}><BlurMask blur={5} style="normal" /></Path>
          : l.t === 'rect' ? <Rect key={i} x={l.x} y={l.y} width={l.w} height={l.h} color={l.color} opacity={l.opacity} /> : null))}
      </Group>
      <Group transform={drop}>
        {rain.map((l, i) => (l.t === 'line' ? <Line key={i} p1={vec(l.x1, l.y1)} p2={vec(l.x2, l.y2)} color={l.color} opacity={l.opacity} strokeWidth={l.width} strokeCap="round" /> : null))}
      </Group>
    </Group>
  );
}

/**
 * The full road is about ten times the area of the strip, so it draws in two layers. Everything that
 * holds still (sky, road, the lit part) is drawn once. Only thin things move above it: the lane marks,
 * the light on the road, and rain.
 */
const FullStill = memo(function FullStill({ width, height, all, done, scene, look }: RoadArtProps) {
  const layers = look ? skyLayers(look, width, height) : [];
  return (
    <Canvas pointerEvents="none" style={{ width, height }}>
      <Rect x={0} y={0} width={width} height={height}>
        <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={scene.sky.map((s) => s.color)} positions={scene.sky.map((s) => s.offset)} />
      </Rect>
      {scene.sun ? (
        <Group>
          <Circle cx={scene.sun.x} cy={scene.sun.y} r={scene.sun.r + 9} color="#fff3b0" opacity={0.5}><BlurMask blur={8} style="normal" /></Circle>
          <Circle cx={scene.sun.x} cy={scene.sun.y} r={scene.sun.r} color="#fff3b0" />
        </Group>
      ) : null}
      {scene.clouds.map((c, i) => <Oval key={i} x={c.x} y={c.y - 9} width={c.w} height={18} color="#ffffff" opacity={0.75} />)}
      {scene.stars.map((s, i) => <Circle key={i} cx={s.x} cy={s.y} r={s.r} color="#fff8dc" opacity={0.85} />)}
      {scene.moon ? (
        <Group>
          <Circle cx={scene.moon.x} cy={scene.moon.y} r={scene.moon.r} color="#fff8dc" />
          <Circle cx={scene.moon.x + scene.moon.r / 2} cy={scene.moon.y - scene.moon.r * 0.375} r={scene.moon.r - 1} color="#141833" />
        </Group>
      ) : null}
      {layers.map((l, i) => (l.t === 'path' ? <Path key={i} path={l.d} style="stroke" strokeWidth={l.width} strokeCap="round" color={l.color} opacity={l.opacity}><BlurMask blur={5} style="normal" /></Path>
        : l.t === 'rect' ? <Rect key={i} x={l.x} y={l.y} width={l.w} height={l.h} color={l.color} opacity={l.opacity} /> : null))}
      <Path path={all} style="stroke" strokeWidth={FULL_W + 8} strokeCap="round" color="#17140f" opacity={0.35}><BlurMask blur={5} style="normal" /></Path>
      <Path path={all} style="stroke" strokeWidth={FULL_W + 5} strokeCap="round" color={EDGE} />
      <Path path={all} style="stroke" strokeWidth={FULL_W} strokeCap="round" color={ASPHALT} />
      {done ? (
        <Group>
          <Path path={done} style="stroke" strokeWidth={FULL_W} strokeCap="round" color={LIT} />
          <Path path={done} style="stroke" strokeWidth={4} strokeCap="round" color="#ff5c39" opacity={0.55} />
        </Group>
      ) : null}
    </Canvas>
  );
});

function FullLive({ width, height, all, done, look }: RoadArtProps) {
  const reduce = useReducedMotion();
  const on = useFocused();
  const fast = useSharedValue(0);
  useEffect(() => {
    if (reduce || !on) return undefined;
    fast.value = withRepeat(withTiming(1, { duration: 3200, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(fast);
  }, [reduce, on, fast]);
  const end = useDerivedValue(() => Math.min(1, fast.value * 1.25));
  const start = useDerivedValue(() => Math.max(0, fast.value * 1.25 - 0.12));
  const fade = useDerivedValue(() => (fast.value > 0.8 ? (1 - fast.value) / 0.2 : 1));
  const phase = useDerivedValue(() => -fast.value * 24);
  const drop = useDerivedValue(() => [{ translateY: fast.value * RAIN_GAP }]);
  const rain = look === 'rain' ? skyLayers(look, width, height) : [];
  return (
    <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
      {rain.length ? <Group transform={drop}>{rain.map((l, i) => (l.t === 'line' ? <Line key={i} p1={vec(l.x1, l.y1)} p2={vec(l.x2, l.y2)} color={l.color} opacity={l.opacity} strokeWidth={l.width} strokeCap="round" /> : null))}</Group> : null}
      {done && !reduce ? <Path path={done} style="stroke" strokeWidth={6} strokeCap="round" color="#ffffff" opacity={fade} start={start} end={end} /> : null}
      <Path path={all} style="stroke" strokeWidth={2} strokeCap="round" color={EDGE} opacity={0.8}>
        <DashPathEffect intervals={[3, 9]} phase={phase} />
      </Path>
    </Canvas>
  );
}

export function RoadArt(props: RoadArtProps) {
  return props.full ? <View><FullStill {...props} /><FullLive {...props} /></View> : <StripArt {...props} />;
}

function StripArt({ width, height, all, done, scene, line, look }: RoadArtProps) {
  const reduce = useReducedMotion();
  /** Slow clock, one turn a minute: stars, clouds, the glow. */
  const slow = useSharedValue(0);
  /** Fast clock, one turn every 2.4 s: the light on the road and the lane marks. */
  const fast = useSharedValue(0);
  const on = useFocused();
  useEffect(() => {
    if (reduce || !on) return undefined;
    slow.value = withRepeat(withTiming(1, { duration: 60000, easing: Easing.linear }), -1, false);
    fast.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.linear }), -1, false);
    return () => { cancelAnimation(slow); cancelAnimation(fast); };
  }, [reduce, on, slow, fast]);

  const cometEnd = useDerivedValue(() => Math.min(1, fast.value * 1.25));
  const cometStart = useDerivedValue(() => Math.max(0, fast.value * 1.25 - 0.22));
  const cometFade = useDerivedValue(() => (fast.value > 0.8 ? (1 - fast.value) / 0.2 : 1));
  const phase = useDerivedValue(() => -fast.value * 24);
  const glow = useDerivedValue(() => 0.45 + 0.3 * (0.5 + 0.5 * Math.sin(slow.value * Math.PI * 2 * 20)));
  const halo = useDerivedValue(() => (scene.sun ? scene.sun.r + 5 + 2.5 * Math.sin(slow.value * Math.PI * 2 * 12) : 0));

  const colors = scene.sky.map((s) => s.color);
  const positions = scene.sky.map((s) => s.offset);
  const r = (width - 10) / 2;

  return (
    <Canvas pointerEvents="none" style={{ width, height }}>
      <RoundedRect x={5} y={1} width={width - 10} height={height - 2} r={r}>
        <LinearGradient start={vec(0, 0)} end={vec(0, height)} colors={colors} positions={positions} />
      </RoundedRect>
      <RoundedRect x={5} y={1} width={width - 10} height={height - 2} r={r} style="stroke" strokeWidth={1.5} color={line} />

      {scene.sun ? (
        <Group>
          <Circle cx={scene.sun.x} cy={scene.sun.y} r={halo} color="#fff3b0" opacity={0.5}><BlurMask blur={6} style="normal" /></Circle>
          <Circle cx={scene.sun.x} cy={scene.sun.y} r={scene.sun.r} color="#fff3b0" />
        </Group>
      ) : null}
      {scene.clouds.map((c, i) => <Cloud key={i} c={c} i={i} t={slow} />)}
      {scene.stars.map((s, i) => <Star key={i} s={s} i={i} t={slow} />)}
      {scene.moon ? (
        <Group>
          <Circle cx={scene.moon.x} cy={scene.moon.y} r={scene.moon.r + 5} color="#fff8dc" opacity={0.25}><BlurMask blur={6} style="normal" /></Circle>
          <Circle cx={scene.moon.x} cy={scene.moon.y} r={scene.moon.r} color="#fff8dc" />
          <Circle cx={scene.moon.x + scene.moon.r / 2} cy={scene.moon.y - scene.moon.r * 0.375} r={scene.moon.r - 1} color="#141833" />
        </Group>
      ) : null}

      {look ? <SkyLook layers={skyLayers(look, width, height)} slow={slow} fall={fast} /> : null}

      {/* The road: a soft shadow, a cream kerb, asphalt. */}
      <Path path={all} style="stroke" strokeWidth={ROAD_W + 8} strokeCap="round" color="#17140f" opacity={0.35}><BlurMask blur={5} style="normal" /></Path>
      <Path path={all} style="stroke" strokeWidth={ROAD_W + 5} strokeCap="round" color={EDGE} />
      <Path path={all} style="stroke" strokeWidth={ROAD_W} strokeCap="round" color={ASPHALT} />

      {/* The part already travelled: lit, with a glow that breathes. */}
      {done ? (
        <Group>
          <Path path={done} style="stroke" strokeWidth={ROAD_W + 10} strokeCap="round" color={LIT} opacity={glow}><BlurMask blur={9} style="normal" /></Path>
          <Path path={done} style="stroke" strokeWidth={ROAD_W} strokeCap="round" color={LIT} />
          <Path path={done} style="stroke" strokeWidth={4} strokeCap="round" color="#ff5c39" opacity={0.55} />
          {reduce ? null : (
            <Group opacity={cometFade}>
              <Path path={done} style="stroke" strokeWidth={ROAD_W - 4} strokeCap="round" color="#ffffff" opacity={0.55} start={cometStart} end={cometEnd}><BlurMask blur={4} style="normal" /></Path>
              <Path path={done} style="stroke" strokeWidth={5} strokeCap="round" color="#ffffff" start={cometStart} end={cometEnd} />
            </Group>
          )}
        </Group>
      ) : null}

      {/* Lane marks. They march towards the finish. */}
      <Path path={all} style="stroke" strokeWidth={2} strokeCap="round" color={EDGE} opacity={0.8}>
        <DashPathEffect intervals={[3, 9]} phase={phase} />
      </Path>
    </Canvas>
  );
}
