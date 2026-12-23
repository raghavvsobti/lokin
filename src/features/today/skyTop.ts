import { arcPoint } from './sky';
import type { Part } from './voice';

/** What the Sky top of Today looks like and which stops it shows. Pure: no clock, no stores. */

type Hero = { rose: string; sky: string; butter: string; sand: string; mint: string };
export type SkyLook = { sky: string; far: string; near: string; orb: string; /** Text on the sky: the better read of the two inks. */ ink: string; stars: boolean };

const INK = '#17140f';
const CREAM = '#fbf8f1';
const NIGHT = '#1c2350';

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
export const mix = (a: string, b: string, t: number): string => {
  const x = rgb(a);
  const y = rgb(b);
  return `#${x.map((v, i) => Math.round(v * (1 - t) + y[i]! * t).toString(16).padStart(2, '0')).join('')}`;
};
const lum = (h: string): number => {
  const [r, g, b] = rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [lum(a), lum(b)].sort((m, n) => n - m) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

/**
 * One flat colour per part of the day, taken from the theme, so the sky changes with both.
 * Dark mode keeps the hue and dims it: a bright block that tall would glare.
 */
export function skyLook(part: Part, hero: Hero, dark: boolean): SkyLook {
  const day = part === 'morning' ? { sky: hero.sand, near: hero.butter } : part === 'afternoon' ? { sky: hero.sky, near: hero.mint } : { sky: hero.rose, near: hero.sand };
  const night = part === 'night';
  let sky = night ? mix(NIGHT, hero.sky, 0.06) : day.sky;
  let near = night ? mix(NIGHT, hero.sky, 0.32) : day.near;
  if (dark && !night) { sky = mix(sky, '#12131c', 0.7); near = mix(near, '#12131c', 0.55); }
  if (dark && night) { sky = mix(sky, '#0b0d18', 0.45); near = mix(near, '#0b0d18', 0.45); }
  return {
    sky, near,
    far: night || dark ? mix(sky, near, 0.45) : mix(sky, INK, 0.16),
    orb: night ? '#f3ecd2' : '#ffe98a',
    ink: contrast(sky, INK) >= contrast(sky, CREAM) ? INK : CREAM,
    stars: night,
  };
}

export type SkySlot = { kind: 'stop'; index: number } | { kind: 'more'; where: 'before' | 'after'; count: number };

/**
 * Which stops fit on the arc. All of them when they fit in `cap`. Otherwise a run of them around
 * the current one, with the first or last place telling how many are out of view.
 */
export function skySlots(total: number, focus: number, cap: number): SkySlot[] {
  const stop = (index: number): SkySlot => ({ kind: 'stop', index });
  if (total <= cap) return Array.from({ length: total }, (_, i) => stop(i));
  const at = Math.min(total - 1, Math.max(0, focus));
  let from = Math.min(total - cap, Math.max(0, at - Math.floor(cap / 2)));
  // The current stop never hides behind an end marker.
  if (from > 0 && at === from) from -= 1;
  const out: SkySlot[] = Array.from({ length: cap }, (_, i) => stop(from + i));
  if (from > 0) out[0] = { kind: 'more', where: 'before', count: from + 1 };
  const after = total - (from + cap);
  if (after > 0) out[cap - 1] = { kind: 'more', where: 'after', count: after + 1 };
  return out;
}

/** Where slot `i` of `n` stands: x as a share of the width, y in px from the top of the arc. */
export function slotAt(i: number, n: number, pad: number, rise: number): { x: number; y: number } {
  const t = n <= 1 ? 0.5 : i / (n - 1);
  // A flat half of a sine, so the ends sit on the arc and not on the ground.
  const p = arcPoint(0.16 + t * 0.68, 1, rise);
  const low = arcPoint(0.16, 1, rise).y;
  return { x: pad + t * (1 - pad * 2), y: low === 0 ? 0 : (p.y / low) * rise };
}

/** The stop the sun stands on: the one going on now, else the next one, else the last. -1 with none. */
export function focusOf(phases: readonly string[]): number {
  const now = phases.lastIndexOf('now');
  if (now >= 0) return now;
  const next = phases.indexOf('next');
  return next >= 0 ? next : phases.length - 1;
}
