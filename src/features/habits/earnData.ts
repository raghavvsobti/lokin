/**
 * Plain numbers the Spark shop earns from, one entry per day. Pure over the habits data.
 * Spark reads them through stats (`habits.ticksByDay`, `habits.flameDays`, `habits.stepsDoneByDay`).
 */
import { addDays, dayKey, eachDay, minOf, weekday, type Day, type DayRange, type Min } from '@/lib/time';
import { dayInfo, doneOn, firstDay, statusOf, type Hist } from './streak';
import type { Modes } from './types';
import type { StopsData } from './stops';

/** The main flame on one day. `open` is today before the flame lit. */
export type FlameState = 'lit' | 'rest' | 'frozen' | 'missed' | 'open';

export type FlameDays = {
  /** Every day of the range up to today. */
  days: Record<Day, FlameState>;
  /** Days in a row the main flame had run for when the range starts. */
  runBefore: number;
  /** How the day before the range ended, or null before the first habit. */
  prev: FlameState | null;
};

const stateOn = (d: Hist, k: Day, modes: Modes, now: Day): FlameState => {
  if (k === now) {
    const s = dayInfo(d, k, modes).state;
    return s === 'lit' ? 'lit' : s === 'rest' ? 'rest' : 'open';
  }
  return statusOf(d, k, modes);
};

/** Habits ticked on each day of the range. Days with none are left out. */
export function ticksByDay(d: Hist, range: DayRange): Record<Day, number> {
  const out: Record<Day, number> = {};
  for (const k of eachDay(range)) {
    const n = doneOn(d, k).size;
    if (n) out[k] = n;
  }
  return out;
}

export function flameDays(d: Hist, range: DayRange, modes: Modes, now: Day): FlameDays {
  const first = firstDay(d);
  let runBefore = 0;
  let prev: FlameState | null = null;
  for (let k = first; k < range.from && k < now; k = addDays(k, 1)) {
    const s = statusOf(d, k, modes);
    if (s === 'lit') runBefore += 1;
    else if (s === 'missed') runBefore = 0;
    prev = s;
  }
  const days: Record<Day, FlameState> = {};
  for (const k of eachDay(range)) if (k <= now) days[k] = stateOn(d, k, modes, now);
  return { days, runBefore, prev: range.from > first ? prev : null };
}

/** How many stops had every step ticked on each day of the range. Days with none are left out. */
export function stepsDoneByDay(stops: StopsData, range: DayRange): Record<Day, number> {
  const out: Record<Day, number> = {};
  for (const k of eachDay(range)) {
    const day = stops.checks[k];
    if (!day) continue;
    let n = 0;
    for (const [habitId, ticked] of Object.entries(day)) {
      const steps = stops.steps[habitId] ?? [];
      if (steps.length > 0 && steps.every((s) => ticked.includes(s.id))) n += 1;
    }
    if (n) out[k] = n;
  }
  return out;
}

/** A tick within this many minutes of the habit's start, before or after, is on time. */
export const ON_TIME_MIN = 10;

/** One tick made on its own day: the local minute it was made, and whether that was on time. */
export type TickTime = { min: Min; onTime: boolean };

/**
 * When each tick was made, by day, oldest first. The minute and the on-time flag were written on the tick when it
 * was made (`HabitTick.min`, `HabitTick.onTime`), so a later change of the habit's time or of the phone's zone
 * never changes a past bonus. A tick from before the flag existed is never on time. A tick made for another day
 * than the one it was made on is not listed.
 */
export function tickTimes(d: Hist, range: DayRange): Record<Day, TickTime[]> {
  const out: Record<Day, TickTime[]> = {};
  for (const t of d.ticks) {
    if (t.deletedAt !== null || t.day < range.from || t.day > range.to) continue;
    if (t.min === undefined && dayKey(t.createdAt) !== t.day) continue;
    (out[t.day] ??= []).push({ min: t.min ?? minOf(t.createdAt), onTime: t.onTime === true });
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.min - b.min);
  return out;
}

/** Is a tick made at `min` on its own day on time for a habit that starts at `start`? */
export const isOnTime = (min: Min, start: Min): boolean => Math.abs(min - start) <= ON_TIME_MIN;

/** How a habit went over some days: the days it was planned and the days it was ticked. */
export type TickCount = { id: string; name: string; planned: number; ticks: number };

/** Planned days and ticked days for every active habit over a range. Used for the weekly bounty. */
export function tickCounts(d: Hist, range: DayRange): TickCount[] {
  return d.habits.filter((h) => h.archivedAt === null).sort((a, b) => a.order - b.order).map((h) => {
    const days = eachDay(range).filter((k) => k >= h.activeFrom && h.days[weekday(k)]);
    const ticks = days.filter((k) => doneOn(d, k).has(h.id)).length;
    return { id: h.id, name: h.name, planned: days.length, ticks };
  });
}

/**
 * Of the habits that counted on a day, how many there were and how many were ticked on time. Boss day reads it.
 * A closed day reads its own snapshot, so editing habits later never changes it. On time is the flag written on
 * the tick when it was made.
 */
export function onTimeDay(d: Hist, day: Day, modes: Modes): { planned: number; onTime: number } {
  const counting = dayInfo(d, day, modes).counting;
  const onTime = counting.filter((id) => d.ticks.some((t) => t.deletedAt === null && t.habitId === id && t.day === day && t.onTime === true)).length;
  return { planned: counting.length, onTime };
}
