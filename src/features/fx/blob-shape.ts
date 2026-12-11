import { HERO } from '@/theme';
/** Same three moods as the journal store; kept here so fx does not import another feature store. */
type Mood = 'Good' | 'Okay' | 'Low';

/** Eight radius factors around the blob, clockwise from 12 o'clock. */
export type Look = { radii: readonly number[]; color: string; word: string };

export const MOOD_LOOK = {
  Good: { radii: [1.04, 0.98, 1.06, 0.98, 1.04, 0.98, 1.06, 0.98], color: HERO.butter, word: 'Main character energy' },
  Okay: { radii: [0.84, 1.08, 0.84, 1.08, 0.84, 1.08, 0.84, 1.08], color: HERO.sky, word: 'Mid, and that is allowed' },
  Low: { radii: [0.62, 0.7, 0.86, 1.04, 1.1, 1.04, 0.86, 0.7], color: HERO.rose, word: 'Rough one. Go easy on yourself' },
  none: { radii: [0.78, 0.8, 0.78, 0.8, 0.78, 0.8, 0.78, 0.8], color: HERO.sand, word: 'Pick a vibe' },
} as const satisfies Record<string, Look>;

export const moodLook = (m: Mood | null): Look => (m ? MOOD_LOOK[m] : MOOD_LOOK.none);

/** A smooth closed curve through the points, as an SVG path (Catmull-Rom to cubic). */
export function blobPath(radii: readonly number[], cx: number, cy: number, r: number): string {
  'worklet';
  const n = radii.length;
  const pts = radii.map((k, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    return { x: cx + Math.cos(a) * r * k, y: cy + Math.sin(a) * r * k };
  });
  const at = (i: number) => pts[(i + n) % n];
  const f = (v: number) => v.toFixed(2);
  let d = `M ${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    d += ` C ${f(p1.x + (p2.x - p0.x) / 6)} ${f(p1.y + (p2.y - p0.y) / 6)} ${f(p2.x - (p3.x - p1.x) / 6)} ${f(p2.y - (p3.y - p1.y) / 6)} ${f(p2.x)} ${f(p2.y)}`;
  }
  return `${d} Z`;
}

export function lerp(a: number, b: number, t: number): number {
  'worklet';
  return a + (b - a) * t;
}

function chan(hex: string, i: number): number {
  'worklet';
  return parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
}

/** Blend two #rrggbb colours. `t` is clamped to 0..1. */
export function lerpColor(a: string, b: string, t: number): string {
  'worklet';
  const k = Math.min(1, Math.max(0, t));
  return `#${[0, 1, 2].map((i) => Math.round(lerp(chan(a, i), chan(b, i), k)).toString(16).padStart(2, '0')).join('')}`;
}
