export type Mote = { x: number; y: number; r: number; period: number; delay: number; hue: number };

/** Small deterministic generator so a session always glows the same way and tests can see it. */
function rng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5;
    return ((h >>> 0) % 100000) / 100000;
  };
}

/** `n` slow particles inside a `w` by `h` box. Periods are 4 to 10 seconds. */
export function motes(n: number, seed: string, w: number, h: number): Mote[] {
  const next = rng(seed || 'glow');
  return Array.from({ length: n }, () => ({
    x: Math.round(next() * w),
    y: Math.round(next() * h),
    r: 2 + next() * 5,
    period: 4000 + Math.round(next() * 6000),
    delay: Math.round(next() * 3000),
    hue: Math.floor(next() * 3),
  }));
}
