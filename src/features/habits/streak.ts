/**
 * Streak rules (docs/SCOPE.md > Rules > Streaks), as pure functions.
 * - A habit's flame lights when it is done. Rest days and paused days never break it.
 * - The main flame lights when the day reaches the daily target (1, 3 or all habits).
 * - A frozen day (a streak freeze was spent) is skipped, not broken.
 */
import { addDays, monthCells, today as todayKey, wd } from '@/features/today/dates';
import type { Habit, HabitsData, Mode } from './types';

export const MILESTONES = [7, 14, 30, 50, 100, 365] as const;

export const isDone = (d: HabitsData, id: string, k: string) => (d.log[k] ?? []).includes(id);

export function isPaused(h: Habit, k: string, modeDays: Record<string, Mode>) {
  const m = modeDays[k];
  return !!m && h.pauseIn.includes(m);
}

/** The habit is planned for that day: its weekday, after it was made, not paused by a day mode. */
export function scheduledOn(h: Habit, k: string, modeDays: Record<string, Mode>) {
  return k >= h.since && !!h.days[wd(k)] && !isPaused(h, k, modeDays);
}

export function habitStreak(d: HabitsData, h: Habit, modeDays: Record<string, Mode>, now = todayKey()): number {
  let n = isDone(d, h.id, now) ? 1 : 0;
  let k = addDays(now, -1);
  for (let i = 0; i < 2000 && k >= h.since; i++, k = addDays(k, -1)) {
    if (isDone(d, h.id, k)) n++;
    else if (!scheduledOn(h, k, modeDays) || d.frozen.includes(k)) continue;
    else break;
  }
  return n;
}

/** Habits planned for a day that count toward the main flame. */
export function plannedFor(d: HabitsData, k: string, modeDays: Record<string, Mode>) {
  return d.habits.filter((h) => h.counts && scheduledOn(h, k, modeDays));
}

export function needed(d: HabitsData, k: string, modeDays: Record<string, Mode>) {
  const n = plannedFor(d, k, modeDays).length;
  return d.target === 'all' ? n : Math.min(d.target, n);
}

export function doneCount(d: HabitsData, k: string, modeDays: Record<string, Mode>) {
  return plannedFor(d, k, modeDays).filter((h) => isDone(d, h.id, k)).length;
}

/** Day state for the main flame. */
export function dayState(d: HabitsData, k: string, modeDays: Record<string, Mode>): 'lit' | 'rest' | 'open' {
  const need = needed(d, k, modeDays);
  if (need === 0) return 'rest';
  return doneCount(d, k, modeDays) >= need ? 'lit' : 'open';
}

export const firstDay = (d: HabitsData) => d.habits.reduce((a, h) => (h.since < a ? h.since : a), todayKey());

/** Main streak and the day it started. */
export function mainStreak(d: HabitsData, modeDays: Record<string, Mode>, now = todayKey()): { n: number; since: string } {
  let n = 0;
  let since = now;
  if (dayState(d, now, modeDays) === 'lit') n = 1;
  const start = firstDay(d);
  let k = addDays(now, -1);
  for (let i = 0; i < 2000 && k >= start; i++, k = addDays(k, -1)) {
    const s = dayState(d, k, modeDays);
    if (s === 'lit') { n++; since = k; }
    else if (s === 'rest' || d.frozen.includes(k)) continue;
    else break;
  }
  return { n, since: n ? since : now };
}

export const nextMilestone = (n: number) => MILESTONES.find((m) => m > n) ?? n + 100;

/** Done share of planned days this month, so far. 'Gym: 6 of 7 so far'. */
export function monthScore(d: HabitsData, h: Habit, modeDays: Record<string, Mode>, now = todayKey()) {
  const [y, m] = now.split('-').map(Number);
  let planned = 0;
  let done = 0;
  for (const k of monthCells(y, m - 1)) {
    if (!k || k > now) continue;
    const did = isDone(d, h.id, k);
    if (did) done++;
    if (did || (scheduledOn(h, k, modeDays) && k !== now)) planned++;
  }
  return { planned, done, pct: planned ? Math.round((done / planned) * 100) : 0 };
}

export type CellState = { fill: boolean; missed: boolean; label: string };

/** Calendar cell for one habit. */
export function habitCell(d: HabitsData, h: Habit, k: string, modeDays: Record<string, Mode>, now = todayKey()): CellState {
  if (isDone(d, h.id, k)) return { fill: true, missed: false, label: '' };
  if (k > now || k < h.since) return { fill: false, missed: false, label: '' };
  if (isPaused(h, k, modeDays)) return { fill: false, missed: false, label: modeDays[k].toLowerCase() };
  if (!h.days[wd(k)]) return { fill: false, missed: false, label: 'rest' };
  if (k === now) return { fill: false, missed: false, label: '' };
  if (d.frozen.includes(k)) return { fill: false, missed: false, label: 'freeze' };
  return { fill: false, missed: true, label: '' };
}

/** Calendar cell for the main flame. */
export function mainCell(d: HabitsData, k: string, modeDays: Record<string, Mode>, now = todayKey()): CellState {
  if (k > now || k < firstDay(d)) return { fill: false, missed: false, label: '' };
  const s = dayState(d, k, modeDays);
  if (s === 'lit') return { fill: true, missed: false, label: '' };
  if (s === 'rest') return { fill: false, missed: false, label: 'rest' };
  if (k === now) return { fill: false, missed: false, label: '' };
  if (d.frozen.includes(k)) return { fill: false, missed: false, label: 'freeze' };
  return { fill: false, missed: true, label: '' };
}

export function celebrateLine(n: number) {
  const words: Record<number, string> = {
    7: 'One week straight. You ate.',
    14: 'Two weeks straight. You ate.',
    30: 'A whole month straight. You ate.',
    50: 'Fifty days straight. Unreal.',
    100: 'Triple digits. Legend behaviour.',
    365: 'A full year. Iconic.',
  };
  return words[n] ?? `${n} days straight. You ate.`;
}
