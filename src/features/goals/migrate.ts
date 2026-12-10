import { newId } from '@/lib/id';
import { parseClock, type Ms } from '@/lib/time';

type Raw = Record<string, unknown>;

const DAY_NAMES = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

/** "Saturday, 7 am" is one day at 7:00. "Daily, 6:15 am" and a bare time are every day. Null when there is no time. */
export function parseNudgeText(text: string): { min: number; days: boolean[] } | null {
  const t = text.toLowerCase();
  const m = /(\d{1,2})(?::(\d{2}))?\s*(am|pm)/.exec(t);
  const min = m ? parseClock(`${m[1]}${m[2] ? `:${m[2]}` : ''} ${m[3]}`) : null;
  if (min === null) return null;
  const named = DAY_NAMES.map((d) => t.includes(d) || t.includes(d.slice(0, 3)));
  return { min, days: named.some(Boolean) && !t.includes('daily') ? named : [true, true, true, true, true, true, true] };
}

/**
 * v2 to v3. Goals had a typed `done`, free text dates and a text nudge. Now `done` is the starting count
 * of a log, dates are words kept for display, and the nudge is a time on named days. Nothing is dropped.
 */
export function migrateGoalsV3(old: Raw, at: Ms): Raw {
  const goals = (Array.isArray(old.goals) ? old.goals : []) as Raw[];
  return {
    goals: goals.map((g) => ({
      id: String(g.id ?? newId()), createdAt: at, updatedAt: at, deletedAt: null,
      name: String(g.name ?? ''), area: g.area === 'Body' || g.area === 'Soul' || g.area === 'Me' ? g.area : 'Me',
      unit: String(g.unit ?? ''), target: Number(g.target) > 0 ? Number(g.target) : 1,
      progress: g.link === 'books' ? { mode: 'books' } : { mode: 'manual' },
      base: g.link === 'books' ? 0 : Number(g.done ?? 0), startDay: '1970-01-01', dueDay: null,
      legacyBy: g.by ? String(g.by) : undefined, nextStep: String(g.next ?? ''),
      nudge: parseNudgeText(String(g.nudge ?? '')), completedAt: null,
    })),
    logs: [],
  };
}
