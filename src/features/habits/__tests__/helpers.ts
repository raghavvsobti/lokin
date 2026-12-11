import { create } from '@/lib/record';
import { addDays, type Day } from '@/lib/time';
import { closeDays } from '../streak';
import type { Habit, HabitsData, HabitTick, Modes } from '../types';

/** The day every habits test treats as today. */
export const TODAY: Day = '2026-12-10';
export const EVERY_DAY = [true, true, true, true, true, true, true];
export const WEEKDAYS_ONLY = [true, true, true, true, true, false, false];

let n = 0;

export function makeHabit(over: Partial<Habit> = {}): Habit {
  n += 1;
  const id = over.id ?? `h${n}`;
  return {
    ...create<Habit>({ name: id, short: id.slice(0, 8), time: 420, days: EVERY_DAY, pauseIn: ['Sick'], counts: true, icon: 'Sun', order: n, activeFrom: addDays(TODAY, -60), flameFrom: addDays(TODAY, -60), archivedAt: null, id }, 0),
    ...over,
  };
}

export const tickOn = (habitId: string, day: Day): HabitTick => create<HabitTick>({ habitId, day, source: 'tap' }, 0);

/** Ticks for `habitId` on each day, `0` is today and `-1` is yesterday. */
export const ticksFor = (habitId: string, offsets: number[]): HabitTick[] => offsets.map((o) => tickOn(habitId, addDays(TODAY, o)));

export function makeData(over: Partial<HabitsData> = {}): HabitsData {
  return { habits: [], archived: [], ticks: [], snapshots: [], skips: [], celebrations: [], target: 1, settledThrough: '', ...over };
}

/** `data` with a snapshot for every day up to yesterday. */
export function settled(data: HabitsData, modes: Modes = {}, today: Day = TODAY): HabitsData {
  const r = closeDays(data, modes, today, 1);
  return r ? { ...data, ...r } : data;
}

/** Offsets `from` down to `to` inclusive, e.g. `range(-1, -7)` is yesterday back a week. */
export const range = (from: number, to: number): number[] => {
  const out: number[] = [];
  for (let i = from; i >= to; i--) out.push(i);
  return out;
};
