import { useMemo, useRef, useState } from 'react';
import { PanResponder, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Stroke } from './store';

/** Sketches live in a 358 x 560 space (the canvas size on the artboard) and scale to fit. */
export const SKETCH_W = 358;
export const SKETCH_H = 560;

export const TOOLS = ['Pen', 'Marker', 'Eraser', 'Ruler'] as const;
export type Tool = (typeof TOOLS)[number];

/** The paper is always white, so the eraser paints white. */
const PAPER = '#ffffff';
const INK: Record<Tool, Omit<Stroke, 'd'>> = {
  Pen: { color: '#1d1d1f', width: 5 },
  Marker: { color: '#6b4eff', width: 14, opacity: 0.45 },
  Eraser: { color: PAPER, width: 26 },
  Ruler: { color: '#1d1d1f', width: 5 },
};

type Pt = { x: number; y: number };

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Smooth path through the points (quadratic curves through the midpoints). */
function toPath(pts: Pt[], straight: boolean) {
  if (!pts.length) return '';
  const a = pts[0];
  if (straight || pts.length < 3) {
    const b = pts[pts.length - 1];
    // A single tap still draws a dot.
    return `M${r1(a.x)} ${r1(a.y)}L${r1(b.x + (b === a ? 0.1 : 0))} ${r1(b.y)}`;
  }
  let d = `M${r1(a.x)} ${r1(a.y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i], q = pts[i + 1];
    d += `Q${r1(p.x)} ${r1(p.y)} ${r1((p.x + q.x) / 2)} ${r1((p.y + q.y) / 2)}`;
  }
  const z = pts[pts.length - 1];
  return `${d}L${r1(z.x)} ${r1(z.y)}`;
}

function Paths({ strokes }: { strokes: Stroke[] }) {
  return (
    <>
      {strokes.map((s, i) => (
        <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.width} strokeOpacity={s.opacity ?? 1} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </>
  );
}

/** Read-only sketch at any size. */
export function SketchView({ strokes, width, height }: { strokes: Stroke[]; width: number | `${number}%`; height: number | `${number}%` }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${SKETCH_W} ${SKETCH_H}`}>
      <Paths strokes={strokes} />
    </Svg>
  );
}

/** Finger drawing canvas. Each finished stroke is handed to `onStroke`. */
export function SketchPad({ strokes, tool, onStroke }: { strokes: Stroke[]; tool: Tool; onStroke: (s: Stroke) => void }) {
  const [box, setBox] = useState({ w: SKETCH_W, h: SKETCH_H });
  const [live, setLive] = useState<Pt[]>([]);
  const pts = useRef<Pt[]>([]);
  const ref = useRef({ tool, onStroke, box });
  ref.current = { tool, onStroke, box };

  const pan = useMemo(() => {
    const map = (x: number, y: number): Pt => {
      const { w, h } = ref.current.box;
      const s = Math.min(w / SKETCH_W, h / SKETCH_H);
      return { x: (x - (w - SKETCH_W * s) / 2) / s, y: (y - (h - SKETCH_H * s) / 2) / s };
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        pts.current = [map(e.nativeEvent.locationX, e.nativeEvent.locationY)];
        setLive(pts.current);
      },
      onPanResponderMove: (e) => {
        const p = map(e.nativeEvent.locationX, e.nativeEvent.locationY);
        pts.current = ref.current.tool === 'Ruler' ? [pts.current[0], p] : [...pts.current, p];
        setLive(pts.current);
      },
      onPanResponderRelease: () => {
        const t = ref.current.tool;
        if (pts.current.length) ref.current.onStroke({ d: toPath(pts.current, t === 'Ruler'), ...INK[t] });
        pts.current = [];
        setLive([]);
      },
      onPanResponderTerminate: () => {
        pts.current = [];
        setLive([]);
      },
    });
  }, []);

  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const current: Stroke[] = live.length ? [{ d: toPath(live, tool === 'Ruler'), ...INK[tool] }] : [];

  return (
    <View style={{ flex: 1 }} onLayout={onLayout} {...pan.panHandlers} accessibilityLabel="Drawing canvas">
      <View pointerEvents="none" style={{ flex: 1 }}>
        <Svg width={box.w} height={box.h} viewBox={`0 0 ${SKETCH_W} ${SKETCH_H}`}>
          <Paths strokes={[...strokes, ...current]} />
        </Svg>
      </View>
    </View>
  );
}
