import { formatTime } from '@/lib/format';

import { endOf } from './span';
import { spanText } from './timeline';
import type { Habit } from './types';

export type Pt = { x: number; y: number };
/** One bend of the road: a cubic curve from `a` to `b`. */
export type Seg = { a: Pt; c1: Pt; c2: Pt; b: Pt };

type Stop = Pick<Habit, 'id' | 'name' | 'time' | 'end'>;

/**
 * The road through the stops: start gate, every stop, finish flag. Each bend leaves a point
 * going down and arrives going down, so the road snakes. A bigger `pull` holds it at a stop for
 * longer, so it crosses the screen flatter and leaves room for words beside the stops.
 */
export function segments(points: readonly Pt[], pull = 0.5): Seg[] {
  const out: Seg[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const mid = (b.y - a.y) * pull;
    out.push({ a, c1: { x: a.x, y: a.y + mid }, c2: { x: b.x, y: b.y - mid }, b });
  }
  return out;
}

const mix = (p: Pt, q: Pt, t: number): Pt => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });

/** The first part of a bend, up to `t` (0 to 1). */
export function head(s: Seg, t: number): Seg {
  const p01 = mix(s.a, s.c1, t), p12 = mix(s.c1, s.c2, t), p23 = mix(s.c2, s.b, t);
  const p012 = mix(p01, p12, t), p123 = mix(p12, p23, t);
  return { a: s.a, c1: p01, c2: p012, b: mix(p012, p123, t) };
}

/** The point at `t` on a bend, and which way the road heads there (clockwise degrees from straight down). */
export function at(s: Seg, t: number): Pt & { deg: number } {
  const h = head(s, t);
  const p123 = mix(mix(s.c1, s.c2, t), mix(s.c2, s.b, t), t);
  const dx = p123.x - h.c2.x, dy = p123.y - h.c2.y;
  const deg = dx === 0 && dy === 0 ? 0 : (Math.atan2(-dx, dy) * 180) / Math.PI;
  return { x: h.b.x, y: h.b.y, deg };
}

const n1 = (v: number) => Math.round(v * 10) / 10;

/** SVG path data for a run of bends. */
export function pathOf(segs: readonly Seg[]): string {
  if (segs.length === 0) return '';
  const first = segs[0]!;
  return `M${n1(first.a.x)} ${n1(first.a.y)}` + segs.map((s) => `C${n1(s.c1.x)} ${n1(s.c1.y)} ${n1(s.c2.x)} ${n1(s.c2.y)} ${n1(s.b.x)} ${n1(s.b.y)}`).join('');
}

/**
 * Where the traveler is. Bend 0 runs from the start gate to the first stop, bend i + 1 from stop i
 * to the next stop (or the finish). The traveler leaves stop i when it starts and reaches the next
 * one when that starts. `t` stays off the stops themselves so the traveler never hides one.
 */
export function travel(stops: readonly Stop[], nowMin: number): { k: number; t: number } {
  const n = stops.length;
  if (n === 0) return { k: 0, t: 0 };
  if (nowMin < stops[0]!.time) return { k: 0, t: 0.25 };
  for (let i = 0; i < n; i++) {
    const from = stops[i]!.time;
    const to = i === n - 1 ? endOf(stops[i]!) : stops[i + 1]!.time;
    if (nowMin < to) {
      const raw = (nowMin - from) / Math.max(1, to - from);
      return { k: i + 1, t: Math.min(0.8, Math.max(0.2, raw)) };
    }
  }
  return { k: n, t: 0.8 };
}

/** One line for where the traveler is, shown when it is tapped. */
export function whereLine(stops: readonly Stop[], nowMin: number): string {
  const n = stops.length;
  if (n === 0) return 'No stops yet. Add your first one.';
  const first = stops[0]!;
  if (nowMin < first.time) return `The day starts with ${first.name} at ${formatTime(first.time)}.`;
  // The stop that started last is the one the traveler belongs to.
  let cur = first;
  let next: Stop | undefined;
  for (let i = 0; i < n; i++) {
    if (stops[i]!.time <= nowMin) { cur = stops[i]!; next = stops[i + 1]; }
  }
  if (nowMin < endOf(cur)) return `${cur.name}. ${spanText(endOf(cur) - nowMin)} left.`;
  if (next) return `On the way to ${next.name}. ${spanText(next.time - nowMin)} to go.`;
  return 'End of the road for today.';
}
