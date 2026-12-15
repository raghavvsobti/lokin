import { plural } from '@/lib/format';
import { addDays, dayKey, diffDays, startOfWeek, type Day, type Ms } from '@/lib/time';

import type { Entry, GoalKind, GoalStep, PrivateData, Tracker } from './store';

const live = <T extends { deletedAt: number | null }>(l: readonly T[]) => l.filter((r) => r.deletedAt === null);

/** How far back the clean day count looks. A longer quit still counts its last 400 days. */
export const LOOKBACK_DAYS = 400;
/** A freeze is earned every 7 clean days in a row. */
export const FREEZE_EVERY = 7;
/** At most this many freezes are earned in one calendar month, and at most this many are held. */
export const FREEZE_MAX = 2;

const byDay = (a: GoalStep, b: GoalStep) => a.day.localeCompare(b.day);

/** Trackers that are still there: not deleted. */
export const liveTrackers = (list: readonly Tracker[]): Tracker[] => live(list);
/** Trackers shown on the list: not deleted, not archived. */
export const activeTrackers = (list: readonly Tracker[]): Tracker[] => live(list).filter((t) => !t.archived);

/** The goal that applied on `day`: the newest change on or before it. Null before one was set. */
export function goalOn(history: readonly GoalStep[], day: Day): GoalKind | null {
  const hit = history.filter((g) => g.day <= day).sort(byDay).pop();
  return hit ? hit.kind : null;
}

/** Live entries of one tracker. */
export const entriesOf = (entries: readonly Entry[], trackerId: string): Entry[] => live(entries).filter((e) => e.trackerId === trackerId);

/** The set of days with at least one entry. */
export const entryDays = (entries: readonly Entry[]): Set<Day> => new Set(live(entries).map((e) => dayKey(e.at)));

/** Entries on one day, oldest first. */
export const entriesOn = (entries: readonly Entry[], day: Day): Entry[] => live(entries).filter((e) => dayKey(e.at) === day).sort((a, b) => a.at - b.at);

/** Whole days since the newest entry that has happened: 0 is today. Null with none. */
export function daysSinceLast(entries: readonly Entry[], today: Day, at: Ms): number | null {
  const past = live(entries).filter((e) => e.at <= at);
  if (past.length === 0) return null;
  const last = Math.max(...past.map((e) => e.at));
  return Math.max(0, diffDays(dayKey(last), today));
}

/** Entries from the start of this week through today. Weeks start on Monday. */
export const weekCount = (entries: readonly Entry[], today: Day): number => {
  const from = startOfWeek(today);
  return live(entries).filter((e) => { const d = dayKey(e.at); return d >= from && d <= today; }).length;
};

export type Bar = { from: Day; count: number; label: string };

/** The last 4 weeks, the oldest first and this week last. */
export function weekBars(entries: readonly Entry[], today: Day): Bar[] {
  const start = startOfWeek(today);
  const names = ['3 weeks ago', '2 weeks ago', 'Last week', 'This week'];
  return names.map((label, i) => {
    const from = addDays(start, (i - 3) * 7);
    const to = addDays(from, 6);
    return { from, label, count: live(entries).filter((e) => { const d = dayKey(e.at); return d >= from && d <= to; }).length };
  });
}

export type Run = { streak: number; freezes: number; saved: number };

/** The first day of the Quit stretch the goal is in now. Null when the goal is not Quit. */
export function quitSince(history: readonly GoalStep[], today: Day): Day | null {
  if (goalOn(history, today) !== 'quit') return null;
  let since: Day | null = null;
  let prev: GoalKind | null = null;
  for (const g of [...history].sort(byDay)) {
    if (g.day > today) break;
    if (g.kind === 'quit' && prev !== 'quit') since = g.day;
    prev = g.kind;
  }
  return since;
}

/**
 * The Quit streak: clean days in a row since the stretch began, today counting while it has no entry.
 * Every 7 clean days earns a freeze, at most 2 a calendar month and 2 held. A day with an entry spends
 * a freeze and the streak carries on; with none left it starts again from 0.
 */
export function quitRun(t: Pick<Tracker, 'history'>, entries: readonly Entry[], today: Day): Run {
  const since = quitSince(t.history, today);
  if (since === null) return { streak: 0, freezes: 0, saved: 0 };
  const days = entryDays(entries);
  const earned = new Map<string, number>();
  let streak = 0;
  let freezes = 0;
  let saved = 0;
  const from = diffDays(since, today) > LOOKBACK_DAYS ? addDays(today, -LOOKBACK_DAYS) : since;
  for (let day = from; day <= today; day = addDays(day, 1)) {
    if (!days.has(day)) {
      streak += 1;
      const month = day.slice(0, 7);
      if (streak % FREEZE_EVERY === 0 && freezes < FREEZE_MAX && (earned.get(month) ?? 0) < FREEZE_MAX) {
        freezes += 1;
        earned.set(month, (earned.get(month) ?? 0) + 1);
      }
    } else if (freezes > 0) {
      freezes -= 1;
      saved += 1;
    } else {
      streak = 0;
      saved = 0;
    }
  }
  return { streak, freezes, saved };
}

/** Days that count as clean for one tracker in Quit mode: fully passed, goal was Quit that day, nothing logged. Oldest first. */
export function trackerQuitDays(t: Pick<Tracker, 'history'>, entries: readonly Entry[], today: Day, stopDay: Day | null = null): Day[] {
  if (t.history.length === 0) return [];
  const first = t.history.map((g) => g.day).sort()[0]!;
  const floor = addDays(today, -LOOKBACK_DAYS);
  const days = entryDays(entries);
  const out: Day[] = [];
  // A tracker that was archived or deleted stops giving days from that day on. The days before it already passed and stay.
  const end = stopDay !== null && stopDay < today ? stopDay : today;
  for (let day = first < floor ? floor : first; day < end; day = addDays(day, 1)) {
    if (goalOn(t.history, day) === 'quit' && !days.has(day)) out.push(day);
  }
  return out;
}

/** The day a tracker stopped giving clean days: when it was archived or deleted, the earlier of the two. Null while it is active. */
export function stopDayOf(t: Pick<Tracker, 'archived' | 'archivedAt' | 'deletedAt' | 'updatedAt'>): Day | null {
  const stops: Day[] = [];
  if (t.deletedAt !== null) stops.push(dayKey(t.deletedAt));
  if (t.archived) stops.push(dayKey(t.archivedAt ?? t.updatedAt));
  return stops.length === 0 ? null : stops.sort()[0]!;
}

/**
 * Days that count for Spark: a day is in the list once when at least one Quit tracker had a clean day.
 * An archived or deleted tracker stops giving days from the day it went, but the clean days that had already
 * passed stay, so archiving never lowers Spark that was earned. Oldest first.
 */
export function quitDays(d: PrivateData, today: Day): Day[] {
  const all = new Set<Day>();
  for (const t of d.trackers) for (const day of trackerQuitDays(t, entriesOf(d.entries, t.id), today, stopDayOf(t))) all.add(day);
  return [...all].sort();
}

export type Room = { limit: number; used: number; room: number; over: number };

/** Cut down: this week against the limit. Room never goes below 0, `over` is how far past. */
export function cutRoom(entries: readonly Entry[], limit: number, today: Day): Room {
  const used = weekCount(entries, today);
  return { limit, used, room: Math.max(0, limit - used), over: Math.max(0, used - limit) };
}

/* ---------- copy ---------- */

export const GOAL_NAME: Record<GoalKind, string> = { quit: 'Quit', cut: 'Cut down', track: 'Just track' };
export const GOAL_LINE: Record<GoalKind, string> = {
  quit: 'Count clean days in a row.',
  cut: 'Keep to a weekly limit you set.',
  track: 'Only keep a log. No streak, no judging.',
};

/** The hero number line: `6 days`, `Today`, `1 day`. */
export const sinceBig = (n: number | null): string => (n === null ? 'No logs yet' : n === 0 ? 'Today' : plural(n, 'day'));
/** The line under it. */
export const sinceSub = (n: number | null): string => (n === null ? 'Log when you want. Nothing to prove.' : n === 0 ? 'Logged today.' : 'since your last log');

/** One short, kind line for the goal card. */
export function goalMessage(kind: GoalKind, run: Run, room: Room): string {
  if (kind === 'track') return 'Just tracking. No streaks, no judging.';
  if (kind === 'quit') {
    if (run.streak === 0) return 'A fresh start today. One day at a time.';
    if (run.saved > 0) return `${plural(run.streak, 'clean day')} in a row. A freeze kept your streak safe.`;
    return `${plural(run.streak, 'clean day')} in a row. Keep going.`;
  }
  if (room.over > 0) return `${room.over} past your limit this week. A new week starts Monday.`;
  if (room.room === 0) return 'You are at your limit this week. A new week starts Monday.';
  return `Room for ${room.room} more this week.`;
}

export const freezeLine = (run: Run): string => `Freezes: ${run.freezes} of ${FREEZE_MAX}. Earn one every ${FREEZE_EVERY} clean days, up to ${FREEZE_MAX} a month.`;
