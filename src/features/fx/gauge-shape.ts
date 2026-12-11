/** Geometry for the fill gauges (cup, page, drain, week bars). Pure, so jest can check it. */

export const clamp01 = (n: number): number => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0);

/** A cup: wide mouth, narrower rounded base. SVG path in a w by h box. */
export function cupPath(w: number, h: number): string {
  const inset = w * 0.14;
  const r = Math.min(w, h) * 0.22;
  return `M 0 0 L ${w} 0 L ${w - inset} ${h - r} Q ${w - inset - 1} ${h} ${w - inset - r} ${h} L ${inset + r} ${h} Q ${inset + 1} ${h} ${inset} ${h - r} Z`;
}

/** A page with the top right corner folded. */
export function pagePath(w: number, h: number): string {
  const f = Math.min(w, h) * 0.28;
  return `M 0 0 L ${w - f} 0 L ${w} ${f} L ${w} ${h} L 0 ${h} Z`;
}

/** Top edge of the liquid for a fill of `pct` (0..1) in a box of height `h`. */
export const levelY = (pct: number, h: number): number => h - h * clamp01(pct);

/** Height of one week bar. Planned days are a stub, done days stand tall, rest days are a sliver. */
export type DayState = 'done' | 'planned' | 'rest' | 'missed';
export const barHeight = (s: DayState, h: number): number => (s === 'done' ? h : s === 'planned' ? h * 0.42 : s === 'missed' ? h * 0.22 : h * 0.1);
