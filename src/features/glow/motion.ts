/** Pure maths for the Glow area's motion: tank surface, tilt, arcs, count-ups. No React, so tests stay cheap. */

const G = 9.81;

/** Sideways pull of gravity (m/s2) as -1..1. Junk readings count as level. */
export function tiltOf(ax: number): number {
  'worklet';
  if (!Number.isFinite(ax)) return 0;
  return Math.max(-1, Math.min(1, ax / G));
}

/** Top edge of the water for a 0..1 fill inside a tank `h` tall with `pad` of glass at the top and bottom. */
export function levelTop(h: number, pct: number, pad: number): number {
  'worklet';
  const p = Math.max(0, Math.min(1, pct));
  return h - pad - p * (h - pad * 2);
}

/**
 * Closed SVG path of the water: a surface that leans with `tilt` (-1..1) and ripples with `phase`,
 * down to the floor. `amp` is the ripple height in px.
 */
export function surfacePath(w: number, h: number, top: number, tilt: number, phase: number, amp: number): string {
  'worklet';
  const steps = 14;
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const x = (w * i) / steps;
    const lean = tilt * (x - w / 2) * 0.55;
    const y = Math.max(0, Math.min(h, top + lean + amp * Math.sin((x / w) * Math.PI * 3 + phase)));
    d += `${i === 0 ? 'M' : 'L'}${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10} `;
  }
  return `${d}L${w} ${h} L0 ${h} Z`;
}

/** A full circle from 12 o'clock, clockwise, as an SVG path string. Skia trims it with `end`. */
export function arcPath(cx: number, cy: number, r: number): string {
  'worklet';
  return `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r}`;
}

/** Ease out with a little overshoot-free settle. */
export function ease(t: number): number {
  'worklet';
  const k = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - k, 3);
}

/** The number to show `t` (0..1) of the way from `from` to `to`. Lands exactly on `to`. */
export function countUp(from: number, to: number, t: number): number {
  'worklet';
  if (t >= 1) return to;
  return from + (to - from) * ease(t);
}

export type Star = { lit: boolean; scale: number };

/** One star per night. Lit when there is sleep, sized by how close it got to the goal (capped at 1). */
export function sleepStars(nights: number[], goalMin = 480): Star[] {
  return nights.map((m) => ({ lit: m > 0, scale: m > 0 ? Math.min(1, m / goalMin) : 0 }));
}
