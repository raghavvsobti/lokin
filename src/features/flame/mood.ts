import type { Min } from '@/lib/time';

/** How the flame feels. One mascot, four moods, set by the day. */
export type Mood = 'blazing' | 'warm' | 'shivering' | 'asleep';

export const MOODS: readonly Mood[] = ['blazing', 'warm', 'shivering', 'asleep'];

/** Night runs 23:00 to 5:00. */
export const NIGHT_FROM: Min = 23 * 60;
export const NIGHT_TO: Min = 5 * 60;
/** After this minute with nothing ticked the flame shivers. */
export const LATE_FROM: Min = 18 * 60;

/** Everything the mood reads. Pure data, so tests can feed it by hand. */
export type MoodInput = {
  /** Minutes after local midnight. */
  min: Min;
  /** The main flame is lit today. */
  lit: boolean;
  /** Habits planned today. 0 on a rest day. */
  planned: number;
  /** Habits ticked today. */
  done: number;
  /** Yesterday had habits planned and the streak broke on it. */
  yesterdayMissed: boolean;
  /** When the first stop of today ends, or null with nothing planned. */
  firstEnd: Min | null;
};

/** True from 23:00 up to 5:00. */
export const isNight = (min: Min): boolean => min >= NIGHT_FROM || min < NIGHT_TO;

/**
 * The flame's mood. Night sleeps first. Then a lit flame blazes and a day with some ticks is warm.
 * With nothing ticked: a missed yesterday sleeps, a late day (after 18:00 or after the first stop
 * ended) shivers, and an early or empty day stays warm.
 */
export function moodOf(i: MoodInput): Mood {
  if (isNight(i.min)) return 'asleep';
  if (i.lit) return 'blazing';
  if (i.done > 0) return 'warm';
  if (i.planned === 0) return 'warm';
  if (i.yesterdayMissed) return 'asleep';
  if (i.min >= LATE_FROM || (i.firstEnd !== null && i.min >= i.firstEnd)) return 'shivering';
  return 'warm';
}

/** One line for each mood, for labels. */
export const MOOD_LINE: Record<Mood, string> = {
  blazing: 'Blazing. The flame is lit.',
  warm: 'Warm. One more tick lights it.',
  shivering: 'Shivering. One tick warms it up.',
  asleep: 'Asleep.',
};
