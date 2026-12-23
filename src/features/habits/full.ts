import { at, segments, type Pt, type Seg } from './road';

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
    pts.push({ x: i % 2 === 0 ? x0 + EDGE_X : x0 + lane - EDGE_X, y });
  });
  y += bend(heights[heights.length - 1] ?? 0, 0, lane) + (ride >= heights.length ? RIDE_ROOM : 0);
  const finish = { x: width / 2, y };
  pts.push(finish);
  return { pts, segs: segments(pts, PULL), total: y + FOOT, finish };
}

/** Where the traveler sits on its bend. It stays off the ends, where the words are. */
export function rideAt(geo: FullGeo, k: number, t: number): { t: number; here: Pt & { deg: number } } {
  const held = Math.min(0.7, Math.max(0.3, t));
  return { t: held, here: at(geo.segs[k] ?? geo.segs[0]!, held) };
}
