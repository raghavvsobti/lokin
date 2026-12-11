/** Geometry for the chunky three quarter gauge: starts bottom left, runs clockwise over the top to bottom right. */
const START = 135;
const SWEEP = 270;

export function gaugePoint(pct: number, r: number, cx: number, cy: number): { x: number; y: number } {
  const a = ((START + (SWEEP * Math.max(0, Math.min(100, pct))) / 100) * Math.PI) / 180;
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) };
}

/** SVG path for the whole gauge track. Skia trims it with start and end. */
export function gaugePath(r: number, cx: number, cy: number): string {
  const a = gaugePoint(0, r, cx, cy);
  const b = gaugePoint(100, r, cx, cy);
  return `M ${a.x.toFixed(2)} ${a.y.toFixed(2)} A ${r} ${r} 0 1 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
}

/** Ticks at a quarter, half and three quarters. `hit` once the goal has got past them. */
export function milestones(pct: number): { at: number; hit: boolean }[] {
  return [25, 50, 75].map((at) => ({ at, hit: pct >= at }));
}
