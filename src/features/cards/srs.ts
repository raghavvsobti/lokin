import { addDays, dayKey, type Day } from '@/lib/time';

/**
 * Spaced repetition shared by flash cards and Word drop (docs/SCOPE.md, Memory check):
 * Forgot returns tomorrow, Kinda in 3 days, Easy in 7, then 14 and 30.
 * Due dates are calendar days (`Day`), never a number of milliseconds, so a 23 or 25 hour day cannot move them.
 */
export type Grade = 'forgot' | 'kinda' | 'easy';

export const GRADES: readonly Grade[] = ['forgot', 'kinda', 'easy'];

export const GRADE_LABEL: Record<Grade, string> = { forgot: 'Forgot', kinda: 'Kinda', easy: 'Easy' };

/** Interval in days after a grade, given the current interval (0 = never reviewed). */
export function nextInterval(current: number, grade: Grade): number {
  if (grade === 'forgot') return 1;
  if (grade === 'kinda') return 3;
  if (current >= 14) return 30;
  if (current >= 7) return 14;
  return 7;
}

/** The day something is due after `days`, counted from `from` (today by default). */
export const dueIn = (days: number, from: Day = dayKey()): Day => addDays(from, days);

/** "tomorrow", "3 days", "7 days". */
export function inLabel(days: number): string {
  return days === 1 ? 'tomorrow' : `${days} days`;
}

/** The ladder as text for a Note: "7, 14, then 30 days". Built from the same function as the grades. */
export function ladderText(): string {
  const first = nextInterval(0, 'easy');
  const second = nextInterval(first, 'easy');
  const third = nextInterval(second, 'easy');
  return `${first}, ${second}, then ${third} days`;
}

/** "Next one is due tomorrow" or "in 3 days". `gap` is whole days from today, at least 1. */
export function dueText(gap: number): string {
  return gap <= 1 ? 'tomorrow' : `in ${gap} days`;
}
