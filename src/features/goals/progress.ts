import { live } from '@/lib/record';
import { diffDays, parseDay, type Day, type Ms } from '@/lib/time';
import type { Goal, GoalLog } from './store';

export const ARCHIVE_DAYS = 90;

export type HabitsSnapshot = {
  habits?: readonly { id: string; name: string; deletedAt: number | null }[];
  ticks?: readonly { habitId: string; day: Day; deletedAt: number | null }[];
};
type HabitsSnap = {
  habits?: readonly { id: string; name: string; days?: boolean[]; deletedAt: number | null; archivedAt?: number | null }[];
  ticks?: readonly { habitId: string; day: Day; deletedAt: number | null }[];
} | undefined;

type ReadingSnap = { books?: readonly { status: string; finishedDay: Day | null; deletedAt: number | null }[] } | undefined;

/** Days the habit was done since `since`, through `today`. Null when the habit is gone. */
export function habitDoneCount(h: HabitsSnap, habitId: string, since: Day, today: Day): number | null {
  const habit = h?.habits?.find((x) => x.id === habitId && x.deletedAt === null);
  if (!h || !habit) return null;
  return new Set((h.ticks ?? []).filter((t) => t.habitId === habitId && t.deletedAt === null && t.day >= since && t.day <= today).map((t) => t.day)).size;
}

/** Books finished in the year of `today`. */
export function booksThisYear(r: ReadingSnap, today: Day): number | null {
  if (!r?.books) return null;
  const y = String(parseDay(today).y);
  return r.books.filter((b) => b.deletedAt === null && b.status === 'done' && b.finishedDay?.startsWith(y)).length;
}

export type Done = { done: number; /** "From Pooja" or "From Reading era" for progress the user does not type. */ from?: string };

/** How far along a goal is. Manual goals add up their log. */
export function goalDone(g: Goal, logs: readonly GoalLog[], habits: HabitsSnap, reading: ReadingSnap, today: Day): Done {
  if (g.progress.mode === 'habit') {
    const n = habitDoneCount(habits, g.progress.habitId, g.progress.since, today);
    return { done: n ?? g.base, from: `From ${g.progress.habitName}` };
  }
  if (g.progress.mode === 'books') return { done: booksThisYear(reading, today) ?? 0, from: 'From Reading era' };
  return { done: g.base + live(logs).filter((l) => l.goalId === g.id).reduce((a, l) => a + l.delta, 0) };
}

/** On pace when the share done is at least the share of time gone. Without a due day always on pace. */
export function onPace(g: Pick<Goal, 'startDay' | 'dueDay' | 'target'>, done: number, today: Day): boolean {
  if (!g.dueDay) return true;
  const span = diffDays(g.startDay, g.dueDay);
  if (span <= 0) return done >= g.target;
  const elapsed = Math.min(span, Math.max(0, diffDays(g.startDay, today)));
  return done / g.target >= elapsed / span;
}

export const percent = (done: number, target: number): number => (target > 0 ? Math.min(100, Math.max(0, (done / target) * 100)) : 0);

export type Section = 'Body' | 'Soul' | 'Me' | 'Done' | 'Archived';

/** Where a goal sits on the list. Done goals stay 90 days after completion, then are archived. */
export function sectionOf(g: Goal, done: number, today: Day, dayOf: (at: Ms) => Day): Section {
  if (g.completedAt !== null || done >= g.target) {
    const when = g.completedAt !== null ? dayOf(g.completedAt) : today;
    return diffDays(when, today) > ARCHIVE_DAYS ? 'Archived' : 'Done';
  }
  return g.area;
}

export const isOverdue = (g: Pick<Goal, 'dueDay'>, done: number, target: number, today: Day): boolean => !!g.dueDay && g.dueDay < today && done < target;

/** Pages a day to finish `pagesLeft` by `finishBy`, from `today`. */
export function pagesPerDay(pagesLeft: number, finishBy: Day, today: Day): number {
  const days = Math.max(1, diffDays(today, finishBy));
  return Math.ceil(Math.max(0, pagesLeft) / days);
}

/** "2,5", "2.5" and "1.234,5" all parse. At most 2 decimals. Null for anything else. */
export function parseTarget(text: string): number | null {
  let t = text.trim().replace(/\s/g, '');
  if (!/^[\d.,]+$/.test(t)) return null;
  const lastComma = t.lastIndexOf(',');
  const lastDot = t.lastIndexOf('.');
  if (lastComma >= 0 && lastDot >= 0) t = lastComma > lastDot ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (lastComma >= 0) t = t.replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

