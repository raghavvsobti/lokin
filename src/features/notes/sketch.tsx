import { useRef, useState } from 'react';
import { View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { simplify, toPath, type Pt } from './draw';
import type { Stroke } from './store';

/** Sketches live in a 358 x 560 space (the canvas size on the artboard) and scale to fit. */
export const SKETCH_W = 358;
export const SKETCH_H = 560;

export const TOOLS = ['Pen', 'Marker', 'Eraser', 'Ruler'] as const;
export type Tool = (typeof TOOLS)[number];

/** The four fixed inks. The eraser is not an ink: it removes the strokes it touches. */
const INK: Record<Exclude<Tool, 'Eraser'>, Omit<Stroke, 'd'>> = {
  Pen: { color: '#17140f', width: 5 },
  // lg-allow: a stroke width, not a box
  Marker: { color: '#cf3a1c', width: 14, opacity: 0.45 },
  Ruler: { color: '#17140f', width: 5 },
};

function Paths({ strokes }: { strokes: readonly Stroke[] }) {
  return (
    <>
      {strokes.map((s, i) => (
        <Path key={i} d={s.d} stroke={s.color} strokeWidth={s.width} strokeOpacity={s.opacity ?? 1} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </>
  );
}

/** Read-only sketch at any size. */
export function SketchView({ strokes, width, height }: { strokes: readonly Stroke[]; width: number | `${number}%`; height: number | `${number}%` }) {
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${SKETCH_W} ${SKETCH_H}`}>
      <Paths strokes={strokes} />
    </Svg>
  );
}

/**
 * Finger drawing canvas. A finished pen, marker or ruler stroke goes to `onStroke`, simplified. The eraser hands
 * the path it travelled to `onErase`. Only one touch draws, so a resting palm does nothing.
 */
export function SketchPad({ strokes, tool, onStroke, onErase }: { strokes: readonly Stroke[]; tool: Tool; onStroke: (s: Stroke) => void; onErase: (path: Pt[]) => void }) {
  const [box, setBox] = useState({ w: SKETCH_W, h: SKETCH_H });
  const [live, setLive] = useState<Pt[]>([]);
  const pts = useRef<Pt[]>([]);
  const ref = useRef({ tool, onStroke, onErase, box });
  ref.current = { tool, onStroke, onErase, box };

  const map = (e: GestureResponderEvent): Pt => {
    const { w, h } = ref.current.box;
    const s = Math.min(w / SKETCH_W, h / SKETCH_H);
    return { x: (e.nativeEvent.locationX - (w - SKETCH_W * s) / 2) / s, y: (e.nativeEvent.locationY - (h - SKETCH_H * s) / 2) / s };
  };
  const reset = () => {
    pts.current = [];
    setLive([]);
  };

  const handlers = {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e: GestureResponderEvent) => {
      pts.current = [map(e)];
      setLive(pts.current);
    },
    onResponderMove: (e: GestureResponderEvent) => {
      if (!pts.current.length) return;
      const p = map(e);
      pts.current = ref.current.tool === 'Ruler' ? [pts.current[0], p] : [...pts.current, p];
      setLive(pts.current);
    },
    onResponderRelease: (e: GestureResponderEvent) => {
      const { tool: t, onStroke: add, onErase: erase } = ref.current;
      const path = pts.current;
      if (path.length) {
        if (t === 'Eraser') erase(path);
        else add({ d: toPath(t === 'Ruler' ? path : simplify(path), t === 'Ruler'), ...INK[t] });
      }
      void e;
      reset();
    },
    onResponderTerminate: reset,
  };

  const onLayout = (e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const current: Stroke[] = live.length && tool !== 'Eraser' ? [{ d: toPath(live, tool === 'Ruler'), ...INK[tool] }] : [];
  const trail: Stroke[] = live.length && tool === 'Eraser' ? [{ d: toPath(live), color: '#ff3b30', width: 2, opacity: 0.6 }] : [];

  return (
    <View style={{ flex: 1 }} onLayout={onLayout} {...handlers} accessible accessibilityRole="image" accessibilityLabel="Drawing canvas">
      <View pointerEvents="none" style={{ flex: 1 }}>
        <Svg width={box.w} height={box.h} viewBox={`0 0 ${SKETCH_W} ${SKETCH_H}`}>
          <Paths strokes={[...strokes, ...current, ...trail]} />
        </Svg>
      </View>
    </View>
  );
}
