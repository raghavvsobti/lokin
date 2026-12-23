import { at, pathOf, segments, type Pt, type Seg } from './road';
import { minAt, scene, type Anchor, type Scene } from './road-art';

/** The lane the road swings in never gets wider than this, so a tablet keeps the words beside the stops. */
export const LANE = 480;
/** How far a stop sits from the edge of the lane. */
export const EDGE_X = 62;
/** From a stop to its words. */
export const WORDS_X = 36;
/** How long a bend holds its side. See `segments`. */
export const PULL = 0.92;
const LEAST = 84;
/** Extra road where the traveler is, so it and its clock sit clear of the words. */
export const RIDE_ROOM = 60;
const FOOT = 84;

/** How far down a bend the road is, 0 to 1, when it reaches the words beside the stop it left. A narrow phone gets there sooner. */
function reach(lane: number): number {
  const goal = WORDS_X / (lane - 2 * EDGE_X);
  let lo = 0, hi = 0.5;
  for (let i = 0; i < 24; i++) { const t = (lo + hi) / 2; if (3 * t * t - 2 * t * t * t < goal) lo = t; else hi = t; }
  return 3 * lo * (1 - lo) ** 2 * PULL + 3 * lo * lo * (1 - lo) * (1 - PULL) + lo ** 3;
}

/** The road between two stops, long enough that it passes under the words of one and over the words of the next. */
export const bend = (a: number, b: number, lane: number): number => Math.max(LEAST, Math.ceil((Math.max(a, b) / 2 + 16) / reach(lane)));

export type FullGeo = { pts: Pt[]; segs: Seg[]; total: number; finish: Pt };

/**
 * The full road: stops left and right in turn, spaced by how tall their words are. `heights` are the
 * words of each stop in order, `ride` is the bend the traveler is on.
 */
export function layoutFull(heights: readonly number[], width: number, ride: number): FullGeo {
  const lane = Math.min(width, LANE);
  const x0 = (width - lane) / 2;
  const pts: Pt[] = [{ x: width / 2, y: -24 }];
  let y = 0;
  heights.forEach((h, i) => {
    y += i === 0 ? Math.max(46, h / 2 + 24) : bend(heights[i - 1]!, h, lane);
    if (i === ride) y += i === 0 ? 96 : RIDE_ROOM;
    y = Math.round(y);
    pts.push({ x: i % 2 === 0 ? x0 + EDGE_X : x0 + lane - EDGE_X, y });
  });
  y += bend(heights[heights.length - 1] ?? 0, 0, lane) + (ride >= heights.length ? RIDE_ROOM : 0);
  y = Math.round(y);
  const finish = { x: width / 2, y };
  pts.push(finish);
  return { pts, segs: segments(pts, PULL), total: Math.round(y + FOOT), finish };
}

/** Where the traveler sits on its bend. It stays off the ends, where the words are. */
export function rideAt(geo: FullGeo, k: number, t: number): { t: number; here: Pt & { deg: number } } {
  const held = Math.min(0.7, Math.max(0.3, t));
  return { t: held, here: at(geo.segs[k] ?? geo.segs[0]!, held) };
}

/* ---------- the picture under it ---------- */

/** One stop as the picture needs it: when it starts and ends, and how tall its words are. */
export type Row = readonly [time: number, end: number, height: number];

export type Plan = { geo: FullGeo; anchors: Anchor[]; scene: Scene; all: string; dashes: string[] };

/** Clouds sit in the free corner of a bend, off the road and off the words. The bend the traveler is on has none. */
function cloudsFor(geo: FullGeo, rows: readonly Row[], width: number, ride: number, day: (y: number) => boolean): Scene['clouds'] {
  const out: Scene['clouds'] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const a = geo.pts[i + 1]!, b = geo.pts[i + 2]!;
    const mid = (a.y + b.y) / 2;
    if (i + 1 === ride || !day(mid)) continue;
    const w = 42 + ((i * 7) % 3) * 8;
    const left = (i >> 1) % 2 === 0;
    // Beside the stop the road leaves, the free corner is low. On the other side it is high.
    const low = (a.x < b.x) === left;
    const y = low ? Math.min(mid + 17, b.y - rows[i + 1]![2] / 2 - 4) : mid - 1;
    out.push({ x: left ? 4 - (i % 3) * 7 : width - w - 4 + (i % 3) * 7, y, w });
  }
  return out;
}

/** Everything the full road draws once: where it runs, its sky, and its lane marks bend by bend. */
export function planFull(rows: readonly Row[], width: number, ride: number): Plan {
  const geo = layoutFull(rows.map((r) => r[2]), width, ride);
  const anchors: Anchor[] = rows.map((r, i) => ({ min: r[0], y: geo.pts[i + 1]!.y }));
  const last = rows[rows.length - 1];
  if (last) anchors.push({ min: Math.max(last[1], last[0]), y: geo.total });
  const sky = scene(anchors, width, geo.total, true);
  const road: Pt[] = geo.segs.flatMap((s) => Array.from({ length: 13 }, (_, i) => at(s, i / 12)));
  // A star shows only in open sky. Beside a letter it reads as a full stop, and half behind the road it reads as a mistake.
  const open = (d: Pt) => !road.some((p) => Math.hypot(p.x - d.x, p.y - d.y) < 27)
    && !(Math.abs(d.y - geo.finish.y - 42) < 32 && Math.abs(d.x - geo.finish.x) < 104)
    && !rows.some((r, i) => { const p = geo.pts[i + 1]!; return Math.abs(d.y - p.y) < r[2] / 2 + 6 && (i % 2 === 0 ? d.x > p.x - 30 : d.x < p.x + 30); });
  const clouds = cloudsFor(geo, rows, width, ride, (y) => { const m = minAt(anchors, y); return m >= 440 && m <= 1050; });
  return { geo, anchors, scene: { ...sky, stars: sky.stars.filter(open), clouds }, all: pathOf(geo.segs), dashes: geo.segs.map((s) => pathOf([s])) };
}

/* ---------- moving along a bend ---------- */

/** Points along part of a bend, and how much road lies behind each. Read with `along` on the UI thread. */
export type Track = { x: number[]; y: number[]; deg: number[]; run: number[]; len: number };

export function trackOf(s: Seg, from: number, to: number, n = 28): Track {
  const pts = Array.from({ length: n + 1 }, (_, i) => at(s, from + ((to - from) * i) / n));
  const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);
  const length = (t0: number, t1: number) => { let sum = 0; for (let i = 0; i < 40; i++) sum += dist(at(s, t0 + ((t1 - t0) * i) / 40), at(s, t0 + ((t1 - t0) * (i + 1)) / 40)); return sum; };
  const run = [length(0, from)];
  for (let i = 1; i <= n; i++) run.push(run[i - 1]! + dist(pts[i - 1]!, pts[i]!));
  return { x: pts.map((p) => p.x), y: pts.map((p) => p.y), deg: pts.map((p) => p.deg), run, len: length(0, 1) };
}

/** The value `v` (0 to 1) of the way through a list, between its points. */
export function along(list: readonly number[], v: number): number {
  'worklet';
  const p = Math.min(1, Math.max(0, v)) * (list.length - 1);
  const i = Math.min(list.length - 2, Math.floor(p));
  return list[i]! + (list[i + 1]! - list[i]!) * (p - i);
}
