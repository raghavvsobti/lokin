/** Tiny fixed-window in-memory limiter. */
export interface Limiter {
  /** Count an attempt. Returns false when the key is over its limit. */
  hit(key: string): boolean;
  reset(key: string): void;
}

export function createLimiter(max: number, windowMs: number): Limiter {
  const entries = new Map<string, { count: number; resetAt: number }>();
  const sweep = (now: number) => {
    for (const [k, e] of entries) if (e.resetAt <= now) entries.delete(k);
  };
  return {
    hit(key) {
      const now = Date.now();
      if (entries.size > 10000) sweep(now);
      let e = entries.get(key);
      if (!e || e.resetAt <= now) {
        e = { count: 0, resetAt: now + windowMs };
        entries.set(key, e);
      }
      e.count += 1;
      return e.count <= max;
    },
    reset(key) {
      entries.delete(key);
    },
  };
}
