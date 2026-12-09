import type { Days } from '@/features/today/dates';

export type Mode = 'Normal' | 'Travel' | 'Sick' | 'Fasting' | 'Holiday';
export const MODES: readonly Mode[] = ['Normal', 'Travel', 'Sick', 'Fasting', 'Holiday'];

export const ICONS = ['Sun', 'Lotus', 'Dumbbell', 'Briefcase', 'Book', 'Leaf', 'Heart'] as const;
export type HabitIcon = (typeof ICONS)[number];

export type Habit = {
  id: string;
  name: string;
  /** Short name under the flames on the Streak screen. */
  short: string;
  /** Minutes after midnight. */
  time: number;
  /** Monday first. */
  days: Days;
  /** Day modes that pause this habit. */
  pauseIn: Mode[];
  /** Counts toward the main (day) flame. */
  counts: boolean;
  icon: HabitIcon;
  best: number;
  /** First day it was tracked, 'YYYY-MM-DD'. */
  since: string;
};

export type Target = 1 | 3 | 'all';

export type HabitsData = {
  habits: Habit[];
  /** Day key -> ids of habits done that day. */
  log: Record<string, string[]>;
  /** Days saved by a streak freeze. */
  frozen: string[];
  /** Freezes in hand, 0..2. */
  freezes: number;
  target: Target;
  mainBest: number;
  /** Last day the freeze and earn rules were applied. */
  settled: string;
  /** Lit days in a row since the last earned freeze. */
  litRun: number;
};
