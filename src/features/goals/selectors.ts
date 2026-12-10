import './store';
import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, diffDays, eachDay, type DayRange } from '@/lib/time';
import { goalDone, percent } from './progress';

import type { HabitsSnapshot } from './progress';

declare module '@/lib/stats' {
  interface StatMap {
    'goals.activeCount': { arg: void; value: number };
    'goals.habitChoices': { arg: void; value: { id: string; name: string }[] };
    'goals.habitSnap': { arg: void; value: HabitsSnapshot };
    'goals.movedIn': { arg: DayRange; value: { name: string; pct: number; dueIn: number | null }[] };
  }
}

registerStats([
  defineStat({
    id: 'goals.habitSnap',
    needs: ['habits'],
    daily: false,
    fn: (s) => {
      // Archived habits still count: archive is not delete, and a goal linked to one keeps its link.
      const h = s.habits as unknown as { habits?: HabitsSnapshot['habits']; archived?: HabitsSnapshot['habits']; ticks?: HabitsSnapshot['ticks'] } | undefined;
      return h?.habits ? { habits: [...h.habits, ...(h.archived ?? [])].map((x) => ({ id: x.id, name: x.name, deletedAt: x.deletedAt })), ticks: (h.ticks ?? []).map((t) => ({ habitId: t.habitId, day: t.day, deletedAt: t.deletedAt })) } : null;
    },
  }),
  // null until a goal exists, so Brain shows "Add one" and not "0 active".
  defineStat({
    id: 'goals.activeCount',
    needs: ['goals', 'habits', 'reading'],
    fn: (s, at) => {
      const goals = live(s.goals.goals);
      if (!goals.length) return null;
      const today = dayKey(at);
      return goals.filter((g) => g.completedAt === null && goalDone(g, s.goals.logs, s.habits as never, s.reading as never, today).done < g.target).length;
    },
  }),
  defineStat({
    id: 'goals.habitChoices',
    needs: ['habits'],
    daily: false,
    fn: (s) => {
      const h = (s.habits as unknown as { habits?: { id: string; name: string; deletedAt: number | null }[] } | undefined)?.habits ?? [];
      const rows = h.filter((x) => x.deletedAt === null).map((x) => ({ id: x.id, name: x.name }));
      return rows.length ? rows : null;
    },
  }),
  defineStat({
    id: 'goals.movedIn',
    needs: ['goals'],
    daily: false,
    fn: (s, at, r) => {
      const days = new Set(eachDay(r));
      const today = dayKey(at);
      const rows = live(s.goals.goals)
        .filter((g) => live(s.goals.logs).some((l) => l.goalId === g.id && days.has(l.day) && l.delta > 0))
        .map((g) => ({ name: g.name, pct: Math.round(percent(goalDone(g, s.goals.logs, undefined, undefined, today).done, g.target)), dueIn: g.dueDay ? diffDays(today, g.dueDay) : null }));
      return rows.length ? rows : null;
    },
  }),
]);
