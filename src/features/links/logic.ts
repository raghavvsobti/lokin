import { dayKey, type Day, type Ms } from '@/lib/time';

import { linkOf } from '../habits/span';
import { scheduledOn } from '../habits/streak';
import type { Habit, HabitLink, Modes } from '../habits/types';

/** Listening of at least this long counts as Zen mode done for the day. */
export const ZEN_MIN_SECS = 60;

/** How many days of answers the links store keeps. */
export const KEEP_DAYS = 3;

/** What is true today about the things a habit can be linked to. */
export type Done = { zenDoneToday: boolean; gymDoneToday: boolean };

/** A habit the app can ask about. */
export type Pending = { id: string; name: string; link: HabitLink };

/**
 * Zen mode is done today when a session was finished today (`endedOn`), or at least one minute
 * was listened today. Rows that are deleted do not count.
 */
export function zenDoneToday(log: readonly { day: Day; secs: number; deletedAt: number | null }[], endedOn: Day | null, today: Day): boolean {
  if (endedOn === today) return true;
  return log.some((l) => l.deletedAt === null && l.day === today && l.secs >= ZEN_MIN_SECS);
}

/** The gym is done today when a workout was finished (not discarded, not still open) today. */
export function gymDoneToday(sessions: readonly { status: string; deletedAt: number | null; endedAt: Ms | null }[], today: Day): boolean {
  return sessions.some((s) => s.deletedAt === null && s.status === 'done' && s.endedAt !== null && dayKey(s.endedAt) === today);
}

/**
 * The habits to ask about: scheduled today, not ticked, not skipped, linked to Zen or the gym
 * (the person's choice, else guessed from the name), the linked thing happened today, and not
 * already answered "Not now" today. `askedKeys` holds the ids of the habits answered today.
 * A habit with `link: null` is never asked.
 */
export function pending(
  habits: readonly Habit[],
  doneSet: ReadonlySet<string>,
  day: Day,
  modeDays: Modes,
  done: Done,
  askedKeys: readonly string[],
  skipped: ReadonlySet<string> = new Set(),
): Habit[] {
  return habits.filter((h) => {
    if (h.deletedAt !== null || !scheduledOn(h, day, modeDays)) return false;
    if (doneSet.has(h.id) || skipped.has(h.id) || askedKeys.includes(h.id)) return false;
    const link = linkOf(h);
    if (link === 'zen') return done.zenDoneToday;
    if (link === 'gym') return done.gymDoneToday;
    return false;
  });
}

/** The question for a habit. */
export function question(link: HabitLink, name: string): string {
  return link === 'zen' ? `You finished a Zen session. Tick ${name}?` : `You finished your gym day. Tick ${name}?`;
}

/** What the toast says after "Tick it". */
export const tickedText = (name: string, lit: boolean): string => (lit ? `${name} ticked. Flame is lit.` : `${name} ticked.`);

/** The answers kept for `today` and the few days before it. */
export function recent(asked: Record<string, string[]>, today: Day): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  const keys = Object.keys(asked).sort().filter((d) => d <= today).slice(-KEEP_DAYS);
  for (const d of keys) out[d] = asked[d];
  return out;
}
