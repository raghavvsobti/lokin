/** The flame-lit burst. Pure, so it is testable and the same on every platform. */

export const CONFETTI_COLORS = ['#ff5c39', '#ffd447', '#8fe0b0', '#92c7ff', '#f6a9bd', '#f0c892'] as const;
/** What a bought confetti style throws: colours and a shape drawn in a 1 by 1 box around 0,0. `bit` is the plain rectangle. */
export type Shape = 'bit' | 'star' | 'heart' | 'moon' | 'dot' | 'flame' | 'lantern';
export type Style = { colors: readonly string[]; shape: Shape };

export const STYLES: Record<string, Style> = {
  classic: { colors: CONFETTI_COLORS, shape: 'bit' },
  stars: { colors: ['#ffd447', '#fff3b0', '#ffb347', '#ffffff'], shape: 'star' },
  hearts: { colors: ['#ff5c7a', '#f6a9bd', '#ff8fa8', '#ffd0dc'], shape: 'heart' },
  rainbow: { colors: ['#ff5c39', '#ffd447', '#8fe0b0', '#92c7ff', '#b69cff', '#f6a9bd'], shape: 'dot' },
  fireworks: { colors: ['#ffd447', '#ffffff', '#ffb347', '#92c7ff'], shape: 'star' },
  colours: { colors: ['#ff3d81', '#ffd447', '#3ddc97', '#4cc9f0', '#b66dff', '#ff8c42'], shape: 'dot' },
  lanterns: { colors: ['#ffd27a', '#f2a93b', '#fff0c4'], shape: 'lantern' },
  crescents: { colors: ['#fff3b0', '#ffd447', '#ffffff'], shape: 'moon' },
  diyas: { colors: ['#ff9f43', '#ffd447', '#ff6b35'], shape: 'flame' },
  snow: { colors: ['#ffffff', '#dcefff', '#bfe0ff'], shape: 'dot' },
};

/** The style for a worn id such as `confetti:stars`. Anything unknown is the classic one. */
export const styleOf = (worn: string | null | undefined): Style => STYLES[worn ? worn.slice(worn.indexOf(':') + 1) : 'classic'] ?? STYLES.classic!;

/** Unit shapes as path data, centred on 0,0 and about 1 across. */
export const SHAPES: Record<Exclude<Shape, 'bit' | 'dot'>, string> = {
  star: 'M0 -0.5 L0.15 -0.15 L0.5 -0.12 L0.22 0.1 L0.3 0.45 L0 0.25 L-0.3 0.45 L-0.22 0.1 L-0.5 -0.12 L-0.15 -0.15 Z',
  heart: 'M0 0.45 C-0.6 0 -0.5 -0.45 -0.2 -0.4 C-0.05 -0.38 0 -0.25 0 -0.2 C0 -0.25 0.05 -0.38 0.2 -0.4 C0.5 -0.45 0.6 0 0 0.45 Z',
  moon: 'M0.2 -0.45 A0.5 0.5 0 1 0 0.2 0.45 A0.38 0.38 0 1 1 0.2 -0.45 Z',
  flame: 'M0 -0.5 C0.3 -0.1 0.3 0.2 0 0.3 C-0.3 0.2 -0.3 -0.1 0 -0.5 Z',
  lantern: 'M-0.25 -0.35 L0.25 -0.35 L0.35 0 L0.25 0.35 L-0.25 0.35 L-0.35 0 Z',
};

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
export function burst(seed: number, n: number, colors: number = CONFETTI_COLORS.length): Piece[] {
  const r = rng(seed);
  return Array.from({ length: n }, () => {
    const angle = -Math.PI / 2 + (r() - 0.5) * Math.PI * 0.95;
    const speed = 260 + r() * 300;
    return { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40, spin: (r() - 0.5) * 14, color: Math.floor(r() * colors), size: 5 + r() * 6 };
  });
}

/** Position, turn and opacity of a piece `t` seconds in, thrown from (ox, oy). */
export function pieceAt(p: Piece, t: number, ox: number, oy: number) {
  'worklet';
  const fade = t <= SPAN * 0.6 ? 1 : Math.max(0, 1 - (t - SPAN * 0.6) / (SPAN * 0.4));
  return { x: ox + p.vx * t, y: oy + p.vy * t + 0.5 * GRAVITY * t * t, rot: p.spin * t, opacity: t >= SPAN ? 0 : fade };
}
