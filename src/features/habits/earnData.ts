/**
 * Plain numbers the Spark shop earns from, one entry per day. Pure over the habits data.
 * Spark reads them through stats (`habits.ticksByDay`, `habits.flameDays`, `habits.stepsDoneByDay`).
 */
import { addDays, eachDay, type Day, type DayRange } from '@/lib/time';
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
