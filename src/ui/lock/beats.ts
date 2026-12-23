import type { SharedValue } from 'react-native-reanimated';

/** The awakening, then the fade into the app. A tap skips both. */
export const STORY_MS = 820;
export const FADE_MS = 180;
/** The beats of the story, as shares of STORY_MS. Each is where a movement starts and where it rests. */
export const BEAT = {
  star: [0, 0.2], urna: [0, 0.16], heart: [0, 0.22], gold: [0.06, 0.52], flame: [0.14, 0.4], ring2: [0.08, 0.46], ring3: [0.16, 0.56], ring4: [0.24, 0.66],
  wave: [0.2, 0.8], lotus: [0.2, 0.6], tree: [0.22, 0.76], dawn: [0.26, 0.86], sun: [0.3, 0.9],
  petals: [0.3, 1], aura: [0.12, 0.8], swell: [0.72, 1],
} as const;

/** Where the figure sits on the screen, and the three clocks the picture moves to. */
export type ArtProps = {
  W: number;
  H: number;
  /** The figure's box: its left and top edge and its width, in screen points. */
  left: number;
  top: number;
  size: number;
  /** One breath every 11 s, 0 to 1. */
  breath: SharedValue<number>;
  /** A slow clock, 0 to 1 every two minutes. */
  clock: SharedValue<number>;
  /** The awakening, 0 asleep to 1 awake. */
  wake: SharedValue<number>;
};

/** 0 before `a`, 1 after `b`, a straight line between. */
export function seg(w: number, a: number, b: number): number {
  'worklet';
  return Math.max(0, Math.min(1, (w - a) / (b - a)));
}
/** The same, eased in and out. */
export function ease(w: number, a: number, b: number): number {
  'worklet';
  const t = Math.max(0, Math.min(1, (w - a) / (b - a)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}
/** A breath as a wave: 0 at rest, 1 at the top of the inhale. */
export function swell(b: number): number {
  'worklet';
  return 0.5 - 0.5 * Math.cos(b * Math.PI * 2);
}
