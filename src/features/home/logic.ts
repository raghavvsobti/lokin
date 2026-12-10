import { addDays, addMonths, atMin, dayKey, diffDays, now, type Day, type Ms } from '@/lib/time';
import { live } from '@/lib/record';
import type { Chore } from './store';

export { dueLabel, everyLine } from '@/features/care/util';

/** The day a chore is next due: a repeat after the last time, or its first due day when never done. */
export function nextDue(c: Pick<Chore, 'lastDone' | 'firstDue' | 'everyMonths' | 'createdAt'>): Day {
  if (c.lastDone) return addMonths(c.lastDone, c.everyMonths);
  return c.firstDue ?? addMonths(dayKey(c.createdAt), c.everyMonths);
}

/**
 * The day a reminder rings. Normally `remindDays` before it is due. When that moment has passed but the
 * chore is not yet due, the next time of day that is still before the due day. Overdue chores get none.
 */
export function pingDayFor(c: Pick<Chore, 'lastDone' | 'firstDue' | 'everyMonths' | 'createdAt' | 'remindDays' | 'remindMin'>, at: Ms = now()): Day | null {
  const due = nextDue(c);
  const today = dayKey(at);
  if (due < today) return null;
  const want = addDays(due, -c.remindDays);
  if (atMin(want, c.remindMin) > at) return want;
  const next = atMin(today, c.remindMin) > at ? today : addDays(today, 1);
  return next <= due ? next : null;
}

/** True when the reminder had to move because its day was already past. */
export const pingIsLate = (c: Parameters<typeof pingDayFor>[0], at: Ms = now()): boolean => {
  const day = pingDayFor(c, at);
  return !!day && day !== addDays(nextDue(c), -c.remindDays);
};

/** Chores due within `days`, overdue ones first. */
export function choresDue(chores: readonly Chore[], days: number, today: Day): Chore[] {
  return live(chores)
    .filter((c) => diffDays(today, nextDue(c)) <= days)
    .sort((a, b) => (nextDue(a) < nextDue(b) ? -1 : nextDue(a) > nextDue(b) ? 1 : 0));
}
