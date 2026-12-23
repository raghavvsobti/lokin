import type { SharedValue } from 'react-native-reanimated';

/** The awakening, then the fade into the app. A tap skips both. */
export const STORY_MS = 2700;
export const FADE_MS = 380;
/** The beats of the story, as shares of STORY_MS. Each is where a movement starts and where it rests. */
export const BEAT = {
  star: [0, 0.12], heart: [0.02, 0.2], gold: [0.1, 0.5], ring2: [0.16, 0.46], ring3: [0.26, 0.58], ring4: [0.36, 0.7],
  wave: [0.4, 0.86], lotus: [0.36, 0.7], tree: [0.4, 0.84], dawn: [0.42, 0.94], sun: [0.48, 0.96],
  petals: [0.46, 1], aura: [0.24, 0.88], swell: [0.84, 1],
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
