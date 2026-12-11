/** Where the sun or moon sits on its arc for a minute of the day. Pure. */

export type SkyBody = { body: 'sun' | 'moon'; /** 0 at the left horizon, 1 at the right. */ t: number };

const RISE = 360;
const SET = 1080;

export function skyPosition(min: number, rise: number = RISE, set: number = SET): SkyBody {
  const m = ((min % 1440) + 1440) % 1440;
  if (m >= rise && m < set) return { body: 'sun', t: (m - rise) / (set - rise) };
  const night = 1440 - (set - rise);
  const into = m >= set ? m - set : m + (1440 - set);
  return { body: 'moon', t: Math.min(1, into / night) };
}

/** A point on a half-sine arc inside w by h. y runs down, so the peak is 0. */
export function arcPoint(t: number, w: number, h: number): { x: number; y: number } {
  'worklet';
  return { x: t * w, y: h - Math.sin(Math.PI * t) * h };
}
