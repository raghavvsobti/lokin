import type { BaseRecord } from '@/lib/record';
import type { MediaRef } from '@/lib/media';
import type { Day, Min, Ms } from '@/lib/time';

export type Priority = 'Low' | 'Medium' | 'High';
export const PRIORITIES: readonly Priority[] = ['Low', 'Medium', 'High'];

/** Steps live inside their task. */
export type Step = { id: string; title: string; doneAt: Ms | null };

export type Todo = BaseRecord & {
  title: string;
  /** 'Car', 'Home'. Compared without case. */
  project: string;
  estimateMin: number | null;
  due: Day | null;
  priority: Priority;
  /** The one big task shown as the main quest. */
  main: boolean;
  steps: Step[];
  doneAt: Ms | null;
  reminderId: string | null;
  /** Id of the note it links to. */
  noteId: string | null;
  order: number;
};

export type Trigger = 'Time' | 'Place' | 'Person';
export const TRIGGERS: readonly Trigger[] = ['Time', 'Place', 'Person'];
export const REPEATS = ['Never', 'Every day', 'Every week', 'Every month', 'Every year'] as const;
export type RepeatR = (typeof REPEATS)[number];
export const NUDGES = ['None', '5 min before', '10 min before', '30 min before', '1 hour before'] as const;
export type Nudge = (typeof NUDGES)[number];
export const NUDGE_MIN: Record<Nudge, number> = { None: 0, '5 min before': 5, '10 min before': 10, '30 min before': 30, '1 hour before': 60 };
export const STYLES = ['Silent', 'Notification', 'Alarm'] as const;
export type Style = (typeof STYLES)[number];
export const SNOOZES = ['5 min', '10 min', '30 min', '1 hour'] as const;
export type Snooze = (typeof SNOOZES)[number];
export const SNOOZE_MIN: Record<Snooze, number> = { '5 min': 5, '10 min': 10, '30 min': 30, '1 hour': 60 };
export const LISTS = ['Home', 'Work', 'Personal', 'Errands'] as const;
export type List = (typeof LISTS)[number];
export const PLACES = ['When I get home', 'When I get to the office', 'When I get to the gym'] as const;

export type ReminderSource = 'user' | 'task' | 'squad' | 'medicine' | 'calls' | 'expiry';

export type Reminder = BaseRecord & {
  title: string;
  /** Where it came from, shown under the title: 'From Squad', 'Mumbai trip'. */
  from: string;
  trigger: Trigger;
  /** The first day it is due. */
  date: Day;
  /** Minutes after midnight, or null for any time that day. */
  time: Min | null;
  place: string;
  /** First name, for an old reminder or a person who is not in Squad. */
  person: string;
  personId?: string | null;
  repeat: RepeatR;
  nudge: Nudge;
  style: Style;
  /** One of the phone's sounds, and its name. Missing plays the usual one. */
  sound?: string;
  soundName?: string;
  snooze: Snooze;
  list: List;
  note: string;
  /** A photo copied into the app's own folder (the store declares it so the media sweep keeps it). */
  photo?: MediaRef;
  /** A v1 photo: a picker cache path that may be gone. Shown while it loads, never swept. */
  photoUri?: string;
  /** Day it was ticked. */
  doneOn?: Day;
  todoId?: string;
  source?: ReminderSource;
  sourceId?: string;
  /** @deprecated Notification ids are not stored any more (D11). Ignored. */
  notifIds?: string[];
};

export type TasksData = { todos: Todo[]; reminders: Reminder[] };
