import { endOf } from './span';
import { minAt, skyAt, type Anchor } from './road-art';
import { travel } from './road';
import type { Habit } from './types';

/** The wide road: one winding road across a tall scene, cards alternating above and below it. */
export const WIDE_H = 424;
/** Where the sky ends and the ground begins. */
export const HORIZON = 158;
/** The middle of the road's swing, how far it swings, and how long one bend is. */
export const ROAD_Y = 216;
export const AMP = 30;
export const BEND = 640;
export const ROAD_W = 46;
export const CARD_W = 168;
/** Cards above the road end here, cards below begin here. */
export const ABOVE_END = 140;
export const BELOW_TOP = 280;
/** The least room between two pins. Cards alternate sides, so same-side cards stay a full card apart. */
export const PIN_GAP = 96;
/** Room left of the first pin and right of the last one. */
export const EDGE_PAD = 120;
export const END_PAD = 150;
export const GATE_X = 44;

/** The road's height at x. `off` shifts the whole scene down when long names need room above. */
export const curveY = (x: number, off = 0): number => ROAD_Y + off + AMP * Math.sin((2 * Math.PI * x) / BEND);
/** Which way the road heads at x, in degrees clockwise from east. */
export const curveDeg = (x: number): number => (Math.atan(AMP * ((2 * Math.PI) / BEND) * Math.cos((2 * Math.PI * x) / BEND)) * 180) / Math.PI;
/** SVG path data for the road from x0 to x1. */
export function curvePath(x0: number, x1: number, off = 0): string {
  let d = '';
  for (let x = x0; x < x1 + 6; x += 6) d += `${d ? 'L' : 'M'}${Math.round(x * 10) / 10} ${Math.round(curveY(x, off) * 10) / 10}`;
  return d;
}

export type WideGeo = {
  /** The width of the whole scene: at least the container, more when the stops need room. */
  width: number;
  /** Where each stop's pin stands, in order. */
  xs: number[];
  gateX: number;
  finishX: number;
  /** Where the traveler is: between the pins by the clock. */
  nowX: number;
  /** Minutes of the day against x, so the sky matches the clock. */
  anchors: Anchor[];
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where everything stands on a road `box` wide. Pins sit by start time, then are pushed apart. */
export function layoutWide(stops: readonly Pick<Habit, 'id' | 'name' | 'time' | 'end'>[], nowMin: number, box: number): WideGeo {
  const n = stops.length;
  const w0 = Math.max(box, EDGE_PAD + END_PAD + PIN_GAP);
  const xs: number[] = [];
  if (n === 1) xs.push(w0 / 2);
  else if (n > 1) {
    const m0 = stops[0]!.time;
    const span = Math.max(1, stops[n - 1]!.time - m0);
    const x0 = EDGE_PAD;
    const x1 = w0 - END_PAD;
    stops.forEach((s, i) => {
      const by = lerp(x0, x1, (s.time - m0) / span);
      xs.push(i === 0 ? x0 : Math.max(by, xs[i - 1]! + PIN_GAP));
    });
  }
  const last = n ? xs[n - 1]! : w0 / 2;
  const width = Math.max(w0, last + END_PAD);
  const finishX = width - 44;
  const m0 = n ? Math.max(0, stops[0]!.time - 60) : 360;
  const anchors: Anchor[] = [{ min: m0, y: GATE_X }];
  stops.forEach((s, i) => anchors.push({ min: Math.max(s.time, anchors[anchors.length - 1]!.min), y: xs[i]! }));
  if (n) anchors.push({ min: Math.max(endOf(stops[n - 1]!), anchors[anchors.length - 1]!.min), y: finishX });
  const pts = [GATE_X, ...xs, finishX];
  const pos = travel(stops, nowMin);
  const nowX = n ? lerp(pts[pos.k]!, pts[pos.k + 1] ?? finishX, pos.t) : width / 2;
  return { width, xs, gateX: GATE_X, finishX, nowX, anchors };
}

/** How far the scene shifts down, and again how much taller it grows, for names that wrap past two lines. */
export function extraHeight(stops: readonly Pick<Habit, 'name'>[]): number {
  const lines = Math.max(2, ...stops.map((s) => Math.ceil(s.name.length / 18)));
  return (lines - 2) * 20;
}

/** About how tall a stop's card draws: time row, name, extra line, status, streak, and Tick it on the stop to do. */
export function cardHeight(s: { name: string; extra?: string; status: 'long' | 'short' | null; hot: boolean }): number {
  const lines = Math.max(1, Math.ceil(s.name.length / 18));
  const rows = [s.hot ? 19 : 17, lines * 19, s.extra ? 16 : 0, s.hot || !s.status ? 0 : s.status === 'long' ? 32 : 16, 18, s.hot ? 46 : 0].filter((r) => r > 0);
  const h = (s.hot ? 25 : 23) + rows.reduce((a, b) => a + b, 0) + 4 * (rows.length - 1);
  return Math.max(h, s.hot ? 128 : 100);
}

/**
 * How far the scene shifts down (and half of how much taller it grows) so every card fits:
 * cards above hang up from ABOVE_END, cards below start at BELOW_TOP. Never less than `extraHeight`.
 */
export function roomFor(cards: readonly { name: string; extra?: string; status: 'long' | 'short' | null; hot: boolean }[]): number {
  let above = 0;
  let below = 0;
  cards.forEach((c, i) => {
    const h = cardHeight(c);
    if (i % 2 === 0) above = Math.max(above, h);
    else below = Math.max(below, h);
  });
  const need = Math.max(0, above + 8 - ABOVE_END, below + 8 - (WIDE_H + 12 - BELOW_TOP));
  return Math.max(Math.ceil(need), extraHeight(cards));
}

/** The sky colour at an x position of the scene. */
export const skyX = (geo: WideGeo, x: number): string => skyAt(minAt(geo.anchors, x));
/** The minute of the day at an x position. */
export const minX = (geo: WideGeo, x: number): number => minAt(geo.anchors, x);
export const isNight = (m: number): boolean => m >= 1185 || m <= 320;

/** Where the sun or the moon stands: up on an arc across its twelve hours. 0 is the horizon line. */
export function arc(nowMin: number): { moon: boolean; lift: number } {
  const day = nowMin >= 360 && nowMin < 1080;
  const p = day ? (nowMin - 360) / 720 : (((nowMin - 1080 + 1440) % 1440) / 720);
  return { moon: !day, lift: Math.sin(Math.PI * Math.min(1, Math.max(0, p))) };
}
