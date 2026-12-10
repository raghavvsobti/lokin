import { newId } from '@/lib/id';
import { dayKey, type Ms } from '@/lib/time';
import { parseNudgeText } from '@/features/goals/migrate';

type Raw = Record<string, unknown>;

/** v2 to v3. Finished instants become days, the nudge becomes a time, free text deadlines stay as words. */
export function migrateReadingV3(old: Raw, at: Ms): Raw {
  const books = (Array.isArray(old.books) ? old.books : []) as Raw[];
  return {
    books: books.map((b) => {
      const status = b.status === 'done' || b.status === 'now' ? b.status : 'next';
      const nudge = typeof b.nudge === 'string' ? parseNudgeText(b.nudge) : null;
      return {
        id: String(b.id ?? newId()), createdAt: at, updatedAt: at, deletedAt: null,
        title: String(b.title ?? ''), pages: Math.max(1, Number(b.pages ?? 1)), page: Number(b.page ?? 0), status,
        startedDay: status === 'now' ? dayKey(at) : null,
        finishedDay: status === 'done' && typeof b.finishedAt === 'number' ? dayKey(b.finishedAt) : status === 'done' ? dayKey(at) : null,
        finishByDay: null, legacyFinishBy: typeof b.finishBy === 'string' && b.finishBy ? b.finishBy : undefined,
        nudge: nudge ? { min: nudge.min } : null, note: String(b.note ?? ''),
      };
    }),
    logs: [],
    prefs: { yearGoal: Math.min(365, Math.max(1, Number(old.yearGoal ?? 12))) },
  };
}
