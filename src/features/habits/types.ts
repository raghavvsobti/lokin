import type { BaseRecord } from '@/lib/record';
import type { Day, Min, Ms } from '@/lib/time';

export type Mode = 'Normal' | 'Travel' | 'Sick' | 'Fasting' | 'Holiday';
export const MODES: readonly Mode[] = ['Normal', 'Travel', 'Sick', 'Fasting', 'Holiday'];

export const ICONS = ['Sun', 'Lotus', 'Dumbbell', 'Briefcase', 'Book', 'Leaf', 'Heart'] as const;
export type HabitIcon = (typeof ICONS)[number];

/** Day -> mode in force that day. Days not listed are Normal. */
export type Modes = Record<string, Mode>;

export type Target = 1 | 3 | 'all';

/** Another part of the app that can finish a habit: a Zen mode session or a gym day. */
export type HabitLink = 'zen' | 'gym';

export type Habit = BaseRecord & {
  name: string;
  /** Short name under the flames on the Streak screen, up to 8 characters. */
  short: string;
  /** When it starts. Minutes after local midnight. */
  time: Min;
  /** When it ends. Minutes after local midnight. Missing on old habits: read it with `endOf`. */
  end?: Min;
  /** What can finish it. `null` means the person said nothing. Missing: guessed from the name, see `linkOf`. */
  link?: HabitLink | null;
  /** Monday first. */
  days: boolean[];
  /** Day modes that pause this habit. */
  pauseIn: Mode[];
  /** Counts toward the main (day) flame. */
  counts: boolean;
  icon: HabitIcon;
  /** Float rank in the Routine. A move writes one record. */
  order: number;
  /** First day it is scheduled. */
  activeFrom: Day;
  /** First day it counts toward the main flame. Later than `activeFrom` when it was made on an already lit day. */
  flameFrom: Day;
  /** Set while the habit sits in Archived. */
  archivedAt: Ms | null;
};

export type TickSource = 'tap' | 'backfill' | 'notification' | 'quickadd' | 'widget';

/** One tick, one record, so two phones ticking different habits never conflict (P2). The tick time is `createdAt`. */
export type HabitTick = BaseRecord & { habitId: string; day: Day; source: TickSource };

/** "Skip today": the habit is left out of that day's plan. It is not missed and the streak holds. One record per habit and day. */
export type HabitSkip = BaseRecord & { habitId: string; day: Day };

/** A streak freeze bought in the Spark shop. `day` is the day it was bought. It counts from then on. */
export type BoughtFreeze = BaseRecord & { day: Day };

export type DayState = 'lit' | 'rest' | 'open';

/** What a closed day looked like. Streak math for closed days reads only these. */
export type DaySnapshot = BaseRecord & {
  day: Day;
  /** Habits scheduled that day. */
  planned: string[];
  /** The planned habits that counted toward the main flame. */
  counting: string[];
  /** Habits ticked that day. */
  done: string[];
  needed: number;
  target: Target;
  mode: Mode;
  state: DayState;
};

/** A milestone run. `shownAt` is null while it waits for the screen. */
export type Celebration = BaseRecord & { scope: string; runStart: Day; n: number; shownAt: Ms | null };

export type HabitsData = {
  /** Active habits. Archived ones live in `archived`. */
  habits: Habit[];
  archived: Habit[];
  ticks: HabitTick[];
  /** Days a habit was skipped on purpose. */
  skips: HabitSkip[];
  snapshots: DaySnapshot[];
  celebrations: Celebration[];
  /** Freezes bought with Spark. */
  boughtFreezes?: BoughtFreeze[];
  target: Target;
  /** Last day a snapshot was written for. Never moves back. */
  settledThrough: Day;
};
