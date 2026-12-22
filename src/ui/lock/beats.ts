import type { SharedValue } from 'react-native-reanimated';

/** The awakening, then the fade into the app. A tap skips both. */
export const STORY_MS = 4400;
export const FADE_MS = 520;
/** The beats of the story, as shares of STORY_MS. Each is where a movement starts and where it rests. */
export const BEAT = {
  star: [0, 0.09], heart: [0.04, 0.17], gold: [0.11, 0.42], ring2: [0.19, 0.45], ring3: [0.29, 0.56], ring4: [0.39, 0.68],
  reach: [0.42, 0.53], wave: [0.53, 0.88], lotus: [0.45, 0.72], tree: [0.5, 0.86], dawn: [0.5, 0.95], sun: [0.56, 0.97],
  petals: [0.55, 1], aura: [0.32, 0.9], swell: [0.88, 1],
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
