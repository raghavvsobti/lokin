import './store';
import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { addDays, dayKey, eachDay, weekday, type Day, type DayRange } from '@/lib/time';
import type { HabitDays } from './mood';
import { counted, streak } from './store';

declare module '@/lib/stats' {
  interface StatMap {
    'journal.streak': { arg: void; value: number };
    'journal.goodDays': { arg: DayRange; value: number };
    'journal.pagesIn': { arg: DayRange; value: number };
    /** Days in the range with a page that has words. For the recap's active days. */
    'journal.pageDays': { arg: DayRange; value: Day[] };
    'journal.habitDays': { arg: void; value: HabitDays[] };
  }
}

/** Habit ticks over the last 60 days, for the Vibe check pattern. Reads the habits snapshot only. */
function habitDays(h: { habits?: readonly { id: string; name: string; days: boolean[]; activeFrom: Day; archivedAt: number | null; deletedAt: number | null }[]; ticks?: readonly { habitId: string; day: Day; deletedAt: number | null }[] } | undefined, today: Day): HabitDays[] {
  if (!h?.habits) return [];
  const from = addDays(today, -59);
  return h.habits.filter((x) => x.deletedAt === null && x.archivedAt === null).map((x) => {
    const start = x.activeFrom > from ? x.activeFrom : from;
    const tracked = start > today ? [] : eachDay({ from: start, to: today }).filter((d) => x.days?.[weekday(d)] !== false);
    const done = new Set((h.ticks ?? []).filter((t) => t.habitId === x.id && t.deletedAt === null).map((t) => t.day));
    return { name: x.name, tracked, done: tracked.filter((d) => done.has(d)) };
  });
}

registerStats([
  defineStat({
    id: 'journal.habitDays',
    needs: ['habits'],
    fn: (s, at) => {
      const rows = habitDays(s.habits as never, dayKey(at));
      return rows.length ? rows : null;
    },
  }),
  // null until a page with words has ever been written, so Brain shows "Start" and not "0 days".
  defineStat({
    id: 'journal.streak',
    needs: ['journal'],
    fn: (s, at) => (s.journal.entries.some(counted) ? streak(s.journal.entries, dayKey(at)) : null),
  }),
  defineStat({
    id: 'journal.goodDays',
    needs: ['journal'],
    daily: false,
    fn: (s, _at, r) => {
      const days = new Set(eachDay(r));
      const rows = live(s.journal.entries).filter((e) => days.has(e.day));
      return rows.length ? rows.filter((e) => e.mood === 'Good').length : null;
    },
  }),
  defineStat({
    id: 'journal.pageDays',
    needs: ['journal'],
    daily: false,
    fn: (s, _at, r) => {
      const days = new Set(eachDay(r));
      const out = [...new Set(s.journal.entries.filter((e) => counted(e) && days.has(e.day)).map((e) => e.day))].sort();
      return out.length ? out : null;
    },
  }),
  defineStat({
    id: 'journal.pagesIn',
    needs: ['journal'],
    daily: false,
    fn: (s, _at, r) => {
      const days = new Set(eachDay(r));
      const n = s.journal.entries.filter((e) => counted(e) && days.has(e.day)).length;
      return n || null;
    },
  }),
]);
