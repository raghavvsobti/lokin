/** The flame-lit burst. Pure, so it is testable and the same on every platform. */

export const CONFETTI_COLORS = ['#ff5c39', '#ffd447', '#8fe0b0', '#92c7ff', '#f6a9bd', '#f0c892'] as const;
export const GRAVITY = 520;
export const SPAN = 1.4;

export type Piece = { vx: number; vy: number; spin: number; color: number; size: number };

/** Once per day, the moment the flame goes from out to lit. */
export function shouldBurst(i: { burstDay: string | undefined; today: string; wasLit: boolean; nowLit: boolean }): boolean {
  return !i.wasLit && i.nowLit && i.burstDay !== i.today;
}

function rng(seed: number) {
  let a = (seed | 0) + 0x6d2b79f5;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `n` pieces thrown up in a fan. Velocities are px per second, y negative is up. */
export function burst(seed: number, n: number): Piece[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => {
    const angle = -Math.PI / 2 + (r() - 0.5) * Math.PI * 0.95;
    const speed = 260 + r() * 300;
    return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40, spin: (r() - 0.5) * 14, color: Math.floor(r() * CONFETTI_COLORS.length), size: 5 + r() * 6 };
  });
}

/** Position, turn and opacity of a piece `t` seconds in, thrown from (ox, oy). */
export function pieceAt(p: Piece, t: number, ox: number, oy: number) {
  'worklet';
  const fade = t <= SPAN * 0.6 ? 1 : Math.max(0, 1 - (t - SPAN * 0.6) / (SPAN * 0.4));
  return { x: ox + p.vx * t, y: oy + p.vy * t + 0.5 * GRAVITY * t * t, rot: p.spin * t, opacity: t >= SPAN ? 0 : fade };
}
