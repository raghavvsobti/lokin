import { Gabarito_700Bold, Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito';
import { Atlas, Canvas, rect, Skia, useFont, useRSXformBuffer, type SkFont } from '@shopify/react-native-skia';
import { useMemo, useState } from 'react';
import { PixelRatio, View } from 'react-native';
import { SensorType, useAnimatedSensor, useFrameCallback, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import { isShake, kickSand, makeSand, sampleGrains, settled, stepSand, type SandState } from './sand';
import { T } from './text';
import type { SandTextProps } from './sand-text';

export type { SandTextProps };

/** At most this many grains per title, so the frame loop stays cheap. */
const MAX_GRAINS = 2600;
/** Layout units per second squared for one m/s² of tilt. */
const G_SCALE = 140;
/** How long the sand stays loose after a shake, in seconds. */
const LOOSE_FOR = 1.8;

type Grains = { home: Float32Array; spacing: number; width: number; height: number };

/** Draw the word once, off screen, and turn its inked pixels into grain homes. Null when it does not fit on one line. */
function makeGrains(font: SkFont, text: string, lineH: number, maxW: number): Grains | null {
  const pd = PixelRatio.get();
  const tw = font.measureText(text).width;
  if (!tw || tw > maxW + 1) return null;
  const width = Math.ceil(tw + 2);
  const height = Math.ceil(lineH);
  const surface = Skia.Surface.Make(Math.ceil(width * pd), Math.ceil(height * pd));
  if (!surface) return null;
  const canvas = surface.getCanvas();
  canvas.scale(pd, pd);
  const paint = Skia.Paint();
  paint.setColor(Skia.Color('#000000'));
  const m = font.getMetrics();
  const baseline = (height - (m.descent - m.ascent)) / 2 - m.ascent;
  canvas.drawText(text, 1, baseline, paint, font);
  surface.flush();
  const px = surface.makeImageSnapshot().readPixels();
  if (!(px instanceof Uint8Array)) return null;
  let spacing = Math.max(1.2, font.getSize() / 28);
  let home = sampleGrains(px, Math.ceil(width * pd), Math.ceil(height * pd), spacing * pd, pd);
  while (home.length / 2 > MAX_GRAINS) {
    spacing *= 1.25;
    home = sampleGrains(px, Math.ceil(width * pd), Math.ceil(height * pd), spacing * pd, pd);
  }
  return home.length ? { home, spacing, width, height } : null;
}

/** A sand grain sprite: a soft white dot, tinted per grain. */
function grainSprite(d: number) {
  const pd = PixelRatio.get();
  const size = Math.max(2, Math.ceil(d * pd));
  const s = Skia.Surface.Make(size, size);
  if (!s) return null;
  const p = Skia.Paint();
  p.setColor(Skia.Color('#ffffff'));
  p.setAntiAlias(true);
  s.getCanvas().drawCircle(size / 2, size / 2, size / 2, p);
  s.flush();
  return { image: s.makeImageSnapshot(), size };
}

/** Grain colours: the text colour with a little light and dark noise, like real sand. */
function grainColors(hex: string, n: number) {
  const base = Skia.Color(hex);
  const out = [];
  for (let i = 0; i < n; i++) {
    const j = 0.86 + Math.random() * 0.28;
    out.push(Float32Array.of(Math.min(1, base[0] * j + (j > 1 ? (j - 1) * 0.5 : 0)), Math.min(1, base[1] * j), Math.min(1, base[2] * j), base[3]));
  }
  return out;
}

function SandCanvas({ grains, color }: { grains: Grains; color: string }) {
  const n = grains.home.length / 2;
  const pd = PixelRatio.get();
  const d = grains.spacing * 1.3;
  const sprite = useMemo(() => grainSprite(d), [d]);
  const sprites = useMemo(() => Array.from({ length: n }, () => rect(0, 0, sprite?.size ?? 2, sprite?.size ?? 2)), [n, sprite]);
  const colors = useMemo(() => grainColors(color, n), [color, n]);

  const state = useSharedValue<SandState>(makeSand(grains.home));
  const loose = useSharedValue(0);
  const rest = useSharedValue(true);
  const tick = useSharedValue(0);
  const prev = useSharedValue({ x: 0, y: 0, z: 0, ready: false });
  const sensor = useAnimatedSensor(SensorType.ACCELEROMETER, { interval: 20 });
  const { width, height } = grains;

  useFrameCallback((f) => {
    'worklet';
    const a = sensor.sensor.value;
    const dt = Math.min(0.033, (f.timeSincePreviousFrame ?? 16) / 1000);
    if (prev.value.ready && isShake(prev.value, a)) {
      loose.value = 1;
      rest.value = false;
      state.modify((s) => { 'worklet'; kickSand(s, 320); return s; });
    }
    prev.value = { x: a.x, y: a.y, z: a.z, ready: true };
    if (rest.value) return;
    loose.value = Math.max(0, loose.value - dt / LOOSE_FOR);
    const world = { width, height, gx: -a.x * G_SCALE, gy: a.y * G_SCALE, loose: loose.value, dt };
    state.modify((s) => { 'worklet'; stepSand(s, world); return s; });
    if (loose.value === 0 && settled(state.value)) rest.value = true;
    tick.value += 1;
  }, true);

  const half = (sprite?.size ?? 2) / pd / 2;
  const transforms = useRSXformBuffer(n, (val, i) => {
    'worklet';
    void tick.value;
    const p = state.value.p;
    val.set(1 / pd, 0, p[2 * i] - half, p[2 * i + 1] - half);
  });

  if (!sprite) return null;
  return (
    <Canvas style={{ width, height }}>
      <Atlas image={sprite.image} sprites={sprites} transforms={transforms} colors={colors} colorBlendMode="modulate" />
    </Canvas>
  );
}

/**
 * A big title drawn as sand with Skia. Shake the phone and the grains spill
 * and slide with the tilt, then settle back into the word. Screen readers
 * read it as one header. It falls back to plain text while the font loads,
 * when reduce motion is on, and when the word needs more than one line.
 */
export function SandText({ children, size, lh, w = 800, color = 'ink', em, accessibilityRole, style }: SandTextProps) {
  const { c } = useTheme();
  const ink = (c as Record<string, string>)[color] ?? color;
  const reduce = useReducedMotion();
  const scale = Math.min(PixelRatio.getFontScale(), 1.6);
  const font = useFont(w === 700 ? Gabarito_700Bold : Gabarito_800ExtraBold, size * scale);
  const [box, setBox] = useState(0);
  const grains = useMemo(() => (font && box && !reduce ? makeGrains(font, children, lh * scale, box) : null), [font, box, reduce, children, lh, scale]);

  if (!grains) {
    return (
      <View onLayout={(e) => setBox(e.nativeEvent.layout.width)} style={style}>
        <T size={size} lh={lh} w={w} title color={color} em={em} accessibilityRole={accessibilityRole}>{children}</T>
      </View>
    );
  }
  return (
    <View accessible accessibilityRole={accessibilityRole} accessibilityLabel={children} style={style}>
      <SandCanvas key={`${children}:${grains.home.length}`} grains={grains} color={ink} />
    </View>
  );
}
