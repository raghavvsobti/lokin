/** Dates and ordering for tasks and reminders. Pure. */
import { addDays, addMonths, diffDays, type Day } from '@/lib/time';
import type { Reminder, Todo } from './types';

const MAX_STEPS = 1300;

/** The i-th day a reminder repeats on. Month and year steps count from the first date, so 31 January goes 28 February, 31 March. */
export function occurrence(r: Pick<Reminder, 'date' | 'repeat'>, i: number): Day {
  switch (r.repeat) {
    case 'Every day':
      return addDays(r.date, i);
    case 'Every week':
      return addDays(r.date, 7 * i);
    case 'Every month':
      return addMonths(r.date, i);
    case 'Every year':
      return addMonths(r.date, 12 * i);
    default:
      return r.date;
  }
}

/** Index of the last occurrence on or before `day`, or -1 when the reminder has not started. */
function lastIndexOn(r: Pick<Reminder, 'date' | 'repeat'>, day: Day): number {
  if (day < r.date) return -1;
  const span = diffDays(r.date, day);
  if (r.repeat === 'Every day') return span;
  if (r.repeat === 'Every week') return Math.floor(span / 7);
  let i = 0;
  while (i < MAX_STEPS && occurrence(r, i + 1) <= day) i++;
  return i;
}

/**
 * The day a reminder is due. A one-off is due on its date. A repeating one is due on the first
 * occurrence after the day it was last ticked, or the newest occurrence up to today when it was
 * missed (it never piles up days of lateness).
 */
export function dueDate(r: Reminder, today: Day): Day {
  if (r.repeat === 'Never') return r.date;
  const ticked = r.doneOn && r.doneOn >= r.date ? r.doneOn : null;
  let i = ticked ? lastIndexOn(r, ticked) + 1 : 0;
  const now = lastIndexOn(r, today);
  if (occurrence(r, i) < today && now > i) i = now;
  return occurrence(r, i);
}

/** Ticked for the occurrence that is showing: a one-off is done for good, a repeating one for today only. */
export const isDoneNow = (r: Reminder, today: Day): boolean => !!r.doneOn && (r.repeat === 'Never' || r.doneOn === today);

/** Days a reminder is late, 0 when it is not. Done reminders are never late. */
export function lateDays(r: Reminder, today: Day): number {
  if (isDoneNow(r, today)) return 0;
  const due = dueDate(r, today);
  return due < today ? diffDays(due, today) : 0;
}

/** Sort for the To do list: late first, then soonest due, then High to Low, then the order they were made. No date goes last. */
export function sortOpen(list: readonly Todo[], today: Day): Todo[] {
  const rank = { High: 0, Medium: 1, Low: 2 } as const;
  const key = (t: Todo) => (t.due === null ? 2 : t.due < today ? 0 : 1);
  return [...list].sort((a, b) => key(a) - key(b) || (a.due ?? '').localeCompare(b.due ?? '') || rank[a.priority] - rank[b.priority] || a.order - b.order);
}

/** Projects used so far, one entry per name ignoring case, first spelling wins. */
export function projectsOf(todos: readonly Todo[]): string[] {
  const seen = new Map<string, string>();
  for (const t of todos) {
    const p = t.project.trim();
    if (p && !seen.has(p.toLowerCase())) seen.set(p.toLowerCase(), p);
  }
  return [...seen.values()];
}
