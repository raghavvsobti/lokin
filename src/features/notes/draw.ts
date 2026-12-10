import type { Stroke } from './store';

/** A point in sketch space (358 x 560). */
export type Pt = { x: number; y: number };

export const MAX_STROKES = 5000;
export const FULL = 'This sketch is full.';
export const HISTORY = 100;
const TOLERANCE = 0.6;

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Distance from `p` to the segment `a`-`b`. */
function segDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

/** Distance between two segments, 0 when they cross. */
function segsDist(a: Pt, b: Pt, c: Pt, d: Pt): number {
  const d1 = cross(a, b, c), d2 = cross(a, b, d), d3 = cross(c, d, a), d4 = cross(c, d, b);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  return Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
}

/** Ramer Douglas Peucker. Keeps the shape within `tol` units. */
export function simplify(pts: readonly Pt[], tol: number = TOLERANCE): Pt[] {
  if (pts.length < 3) return [...pts];
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [lo, hi] = stack.pop() as [number, number];
    let worst = 0, at = -1;
    for (let i = lo + 1; i < hi; i++) {
      const d = segDist(pts[i], pts[lo], pts[hi]);
      if (d > worst) { worst = d; at = i; }
    }
    if (at >= 0 && worst > tol) {
      keep[at] = 1;
      stack.push([lo, at], [at, hi]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Largest distance from any original point to the simplified line. Used by tests. */
export function maxDeviation(original: readonly Pt[], simple: readonly Pt[]): number {
  let worst = 0;
  for (const p of original) {
    let best = Infinity;
    for (let i = 0; i < simple.length - 1; i++) best = Math.min(best, segDist(p, simple[i], simple[i + 1]));
    if (simple.length === 1) best = Math.hypot(p.x - simple[0].x, p.y - simple[0].y);
    worst = Math.max(worst, best);
  }
  return worst;
}

/** Smooth path through the points (quadratic curves through the midpoints). A straight stroke is one line. */
export function toPath(pts: readonly Pt[], straight = false): string {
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

/**
 * The points of a path: every vertex and control point, in order. Enough to test whether a finger path
 * touches a stroke. Understands M L H V C Q S T Z, upper and lower case.
 */
export function pointsOf(d: string): Pt[] {
  const out: Pt[] = [];
  const tokens = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) ?? [];
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0;
  const num = () => Number(tokens[i++]);
  const more = () => i < tokens.length && !/[a-zA-Z]/.test(tokens[i]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase();
    const up = cmd.toUpperCase();
    if (up === 'Z') { x = sx; y = sy; continue; }
    do {
      const ox = rel ? x : 0, oy = rel ? y : 0;
      if (up === 'M' || up === 'L' || up === 'T') { x = ox + num(); y = oy + num(); if (up === 'M') { sx = x; sy = y; } }
      else if (up === 'H') x = ox + num();
      else if (up === 'V') y = oy + num();
      else if (up === 'Q' || up === 'S') { out.push({ x: ox + num(), y: oy + num() }); x = ox + num(); y = oy + num(); }
      else if (up === 'C') { out.push({ x: ox + num(), y: oy + num() }, { x: ox + num(), y: oy + num() }); x = ox + num(); y = oy + num(); }
      else { i++; break; }
      out.push({ x, y });
    } while (more());
  }
  return out;
}

/** The strokes left after the eraser path touched some. A stroke is removed whole when any point of the eraser is within its reach. */
export function eraseWith(strokes: readonly Stroke[], eraser: readonly Pt[], reach = 13): Stroke[] {
  if (!eraser.length) return [...strokes];
  return strokes.filter((s) => {
    const pts = pointsOf(s.d);
    const r = reach + s.width / 2;
    if (pts.length === 0) return true;
    if (pts.length === 1) return !eraser.some((e) => Math.hypot(e.x - pts[0].x, e.y - pts[0].y) <= r);
    for (let i = 0; i < pts.length - 1; i++) {
      for (let j = 0; j < eraser.length; j++) {
        const e = eraser[j];
        if (segDist(e, pts[i], pts[i + 1]) <= r) return false;
        // The eraser path is itself a line, so a quick swipe across a stroke has no point near it.
        if (j > 0 && segsDist(eraser[j - 1], e, pts[i], pts[i + 1]) <= r) return false;
      }
    }
    return true;
  });
}

/** Add a stroke, or say why not. A sketch holds at most 5000 strokes. */
export function addStroke(strokes: readonly Stroke[], stroke: Stroke): { ok: true; strokes: Stroke[] } | { ok: false; error: string } {
  if (strokes.length >= MAX_STROKES) return { ok: false, error: FULL };
  return { ok: true, strokes: [...strokes, stroke] };
}

/** Undo and redo over whole stroke lists. History holds 100 steps. */
export type History = { now: Stroke[]; past: Stroke[][]; future: Stroke[][] };

export const startHistory = (strokes: Stroke[]): History => ({ now: strokes, past: [], future: [] });

/** A new state after a stroke was added or erased. Redo is cleared. */
export const commit = (h: History, next: Stroke[]): History => ({ now: next, past: [...h.past, h.now].slice(-HISTORY), future: [] });

export const undo = (h: History): History => (h.past.length ? { now: h.past[h.past.length - 1], past: h.past.slice(0, -1), future: [h.now, ...h.future] } : h);

export const redo = (h: History): History => (h.future.length ? { now: h.future[0], past: [...h.past, h.now].slice(-HISTORY), future: h.future.slice(1) } : h);
