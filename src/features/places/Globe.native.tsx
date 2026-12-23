'use no memo';
import { BlurMask, Canvas, Fill, FilterMode, ImageShader, MipmapMode, Path, Shader, Skia, useImage, usePathValue } from '@shopify/react-native-skia';
import { useEffect, useMemo, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, runOnJS, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDecay, withDelay, withRepeat, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import { arcAt, DIVE_AT, GLOBE_LOOKS, GLOBE_MIN, GLOBE_SKSL, heatUniform, LAT_MAX, project, projectAt, radiusFor, rgb, wrapLng } from './globe';
import type { GlobeProps } from './Globe';
import type { Spot } from './logic';
import { bunchRadius, sureIn } from './where';
import { HERO } from '@/theme';
import { BUBBLE, FriendBubble, MeBubble, tipLift } from './Pin';

/** The most bubbles the globe carries. Past this the planet is all faces. */
const PINS_MAX = 40;
/** How many short lines make one arc. */
const STEPS = 28;
const DEG = 180 / Math.PI;

export type { GlobeProps } from './Globe';

/** One bubble riding on the planet. It shrinks toward the rim and leaves once it is round the back. */
function Rider({ at, offset, lat, lng, zoom, cx, cy, box, children }: { at: Spot; offset: [number, number]; lat: SharedValue<number>; lng: SharedValue<number>; zoom: SharedValue<number>; cx: number; cy: number; box: number; children: ReactNode }) {
  const st = useAnimatedStyle(() => {
    const r = radiusFor(zoom.value);
    const p = project(at.lat, at.lng, lat.value, lng.value, r);
    const size = 0.6 + 0.4 * Math.min(1, r / 460);
    // Round the back: parked far off screen, so it cannot be tapped through the planet.
    if (p.depth < 0.06) return { opacity: 0, transform: [{ translateX: -9999 }, { translateY: 0 }, { scale: size }] };
    const fade = Math.min(1, (p.depth - 0.06) / 0.2);
    return { opacity: fade, transform: [{ translateX: cx + p.x + offset[0] * size - box / 2 }, { translateY: cy + p.y + offset[1] * size - box / 2 }, { scale: size * (0.8 + 0.2 * fade) }] };
  });
  return <Animated.View pointerEvents="box-none" style={[{ position: 'absolute', left: 0, top: 0, width: box, height: box, alignItems: 'center', justifyContent: 'center' }, st]}>{children}</Animated.View>;
}

/**
 * The Earth, drawn as a real ball: a shader paints land, sea, air and stars for every pixel, and
 * warm spots glow where your people are. One finger turns it and it keeps spinning a little,
 * two fingers pull it closer. Close enough and the street map takes over.
 */
export function Globe({ lat, lng, zoom, show, active, width, height, lift, dark, friends, me, meInitial, selectedId, onPickFriend, onPickPerson, arcs, onGrab, onRest, onDive }: GlobeProps) {
  const effect = useMemo(() => Skia.RuntimeEffect.Make(GLOBE_SKSL), []);
  const earth = useImage(require('../../../assets/map/earth.webp'));
  const cx = width / 2;
  const cy = height / 2 - lift;
  const look = GLOBE_LOOKS[dark ? 'night' : 'day'];
  const heat = useMemo(() => heatUniform([...friends.filter(sureIn).map((f) => ({ lat: f.lat, lng: f.lng, n: sureIn(f) })), ...(me ? [me] : [])]), [friends, me]);
  const tex = earth ? [earth.width(), earth.height()] : [1, 1];
  const paint = useMemo(() => ({ uOcean: rgb(look.ocean), uShelf: rgb(look.shelf), uLand: rgb(look.land), uLandLit: rgb(look.landLit), uBorder: rgb(look.border), uGlow: rgb(look.glow) }), [look]);

  const uniforms = useDerivedValue(() => ({
    uCenter: [cx, cy],
    uR: radiusFor(zoom.value),
    uLook: [lat.value / DEG, lng.value / DEG],
    uTex: tex,
    ...paint,
    uHeat: heat.list,
    uHeatN: heat.n,
  }));

  // The lines fly out from you once, then a few sparks run along them. After that nothing moves, so nothing is redrawn.
  const reduce = useReducedMotion();
  const grow = useSharedValue(0);
  const spark = useSharedValue(1);
  useEffect(() => {
    if (!active || !arcs.length) return;
    if (reduce) { grow.value = 1; return; }
    grow.value = 0;
    spark.value = 0;
    grow.value = withDelay(350, withTiming(1, { duration: 1100 }));
    spark.value = withDelay(1200, withRepeat(withTiming(1, { duration: 2200 }), 4, false));
  }, [active, arcs, reduce, grow, spark]);
  const threads = usePathValue((path) => {
    'worklet';
    const r = radiusFor(zoom.value);
    for (const arc of arcs) {
      let down = false;
      for (let i = 0; i <= STEPS; i++) {
        const at = projectAt(arcAt(arc, (i / STEPS) * grow.value), lat.value, lng.value, r);
        if (!at.seen) { down = false; continue; }
        if (down) path.lineTo(cx + at.x, cy + at.y);
        else path.moveTo(cx + at.x, cy + at.y);
        down = true;
      }
    }
  });
  const sparks = usePathValue((path) => {
    'worklet';
    if (spark.value <= 0 || spark.value >= 1) return;
    const r = radiusFor(zoom.value);
    for (const arc of arcs) {
      for (let i = 0; i < 6; i++) {
        const t = spark.value - i * 0.022;
        if (t <= 0) continue;
        const at = projectAt(arcAt(arc, t), lat.value, lng.value, r);
        if (at.seen) path.addCircle(cx + at.x, cy + at.y, 3.4 - i * 0.5);
      }
    }
  });

  const from = useSharedValue({ lat: 0, lng: 0, zoom: 0 });
  const rest = () => onRest({ lat: lat.value, lng: wrapLng(lng.value) });

  const gesture = useMemo(() => {
    const pan = Gesture.Pan().maxPointers(1).minDistance(2)
      .onStart(() => {
        cancelAnimation(lat); cancelAnimation(lng); cancelAnimation(zoom);
        from.value = { lat: lat.value, lng: lng.value, zoom: zoom.value };
        runOnJS(onGrab)();
      })
      .onUpdate((e) => {
        const k = DEG / radiusFor(zoom.value);
        const la = Math.max(-LAT_MAX, Math.min(LAT_MAX, from.value.lat + e.translationY * k));
        lat.value = la;
        lng.value = from.value.lng - (e.translationX * k) / Math.max(0.3, Math.cos(la / DEG));
      })
      .onEnd((e) => {
        const k = DEG / radiusFor(zoom.value);
        lat.value = withDecay({ velocity: e.velocityY * k, deceleration: 0.996, clamp: [-LAT_MAX, LAT_MAX] });
        lng.value = withDecay({ velocity: (-e.velocityX * k) / Math.max(0.3, Math.cos(lat.value / DEG)), deceleration: 0.996 }, () => { runOnJS(rest)(); });
      });
    const pinch = Gesture.Pinch()
      .onStart(() => {
        cancelAnimation(zoom);
        from.value = { lat: lat.value, lng: lng.value, zoom: zoom.value };
        runOnJS(onGrab)();
      })
      .onUpdate((e) => { zoom.value = Math.max(GLOBE_MIN - 0.35, Math.min(DIVE_AT + 0.6, from.value.zoom + Math.log2(Math.max(0.01, e.scale)))); })
      .onEnd(() => {
        if (zoom.value >= DIVE_AT) runOnJS(onDive)();
        else if (zoom.value < GLOBE_MIN) zoom.value = withSpring(GLOBE_MIN, { damping: 16, stiffness: 180 });
        else runOnJS(rest)();
      });
    const twice = Gesture.Tap().numberOfTaps(2).maxDuration(260)
      .onEnd((_e, ok) => {
        if (!ok) return;
        if (zoom.value + 1 >= DIVE_AT) runOnJS(onDive)();
        else zoom.value = withTiming(zoom.value + 1, { duration: 320 });
      });
    return Gesture.Simultaneous(pan, pinch, twice);
  // The callbacks read the latest props through shared values and stable handlers.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onGrab, onDive, onRest]);

  const fade = useAnimatedStyle(() => ({ opacity: show.value }));
  const box = BUBBLE * 3;
  const roomFor = (n: number) => Math.max(box, bunchRadius(n) * 2 + 60);
  const riders = friends.slice(0, PINS_MAX);

  if (!width || !height) return null;
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View testID="globe" pointerEvents={active ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { backgroundColor: '#04050c' }, fade]}>
        {effect && earth ? (
          <Canvas style={StyleSheet.absoluteFill}>
            <Fill>
              <Shader source={effect} uniforms={uniforms}>
                <ImageShader image={earth} tx="repeat" ty="clamp" fit="none" sampling={{ filter: FilterMode.Linear, mipmap: MipmapMode.None }} />
              </Shader>
            </Fill>
            <Path path={threads} style="stroke" strokeWidth={6} strokeCap="round" strokeJoin="round" color={HERO.pop} opacity={0.55}><BlurMask blur={5} style="normal" /></Path>
            <Path path={threads} style="stroke" strokeWidth={1.6} strokeCap="round" strokeJoin="round" color="#ffe9f3" />
            <Path path={sparks} color={HERO.butter}><BlurMask blur={4} style="solid" /></Path>
          </Canvas>
        ) : null}
        {riders.map((f) => (
          <Rider key={f.id} at={f} offset={[f.offset[0], f.offset[1] + tipLift(f.folk.length)]} lat={lat} lng={lng} zoom={zoom} cx={cx} cy={cy} box={roomFor(f.folk.length)}>
            <FriendBubble f={f} selectedId={selectedId} onPick={onPickFriend} onPickPerson={onPickPerson} />
          </Rider>
        ))}
        {me ? (
          <Rider at={me} offset={[0, 0]} lat={lat} lng={lng} zoom={zoom} cx={cx} cy={cy} box={box}>
            <MeBubble initial={meInitial} />
          </Rider>
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}
