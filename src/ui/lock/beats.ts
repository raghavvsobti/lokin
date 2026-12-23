import type { SharedValue } from 'react-native-reanimated';

/** The awakening, then the fade into the app. A tap skips both. */
export const STORY_MS = 1650;
export const FADE_MS = 230;
/**
 * The beats of the story, as shares of STORY_MS. Each is where a movement starts and where it rests.
 * They follow the old account of the night under the tree: he touches the earth and the earth
 * answers, the light rises in him, the dot between the brows flares, the flame stands on the crown,
 * the halo draws itself, the five colours of the aura roll out, and the morning comes.
 */
export const BEAT = {
  // The first third is the touch and the rising light. The middle is the blaze, which gets the most
  // time on screen. The last fifth is the light taking over.
  touch: [0.02, 0.26], quake: [0.04, 0.24], wave: [0.05, 0.7], star: [0, 0.18],
  heart: [0.03, 0.22], gold: [0.06, 0.42], urna: [0.2, 0.38], flame: [0.26, 0.46],
  ring2: [0.12, 0.42], ring3: [0.18, 0.5], ring4: [0.24, 0.58], aura: [0.16, 0.7], bands: [0.3, 0.84],
  lotus: [0.18, 0.54], tree: [0.2, 0.66], dawn: [0.24, 0.76], sun: [0.28, 0.82],
  petals: [0.26, 1], swell: [0.8, 1],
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
