import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';
import { dueDate, isDoneNow, lateDays } from './due';

declare module '@/lib/stats' {
  interface StatMap {
    'tasks.openCount': { arg: void; value: number };
    'tasks.dueToday': { arg: void; value: number };
    'tasks.late': { arg: void; value: number };
    'tasks.doneIn': { arg: import('@/lib/time').DayRange; value: number };
    'tasks.remindersDueToday': { arg: void; value: number };
    'tasks.remindersLate': { arg: void; value: number };
  }
}

const open = (s: { tasks: { todos: Parameters<typeof live>[0] } }) => (live(s.tasks.todos as never) as import('./types').Todo[]).filter((t) => t.doneAt === null);

registerStats([
  defineStat({ id: 'tasks.openCount', needs: ['tasks'], fn: (s) => open(s as never).length }),
  defineStat({ id: 'tasks.dueToday', needs: ['tasks'], fn: (s, at) => open(s as never).filter((t) => t.due === dayKey(at)).length }),
  defineStat({ id: 'tasks.late', needs: ['tasks'], fn: (s, at) => open(s as never).filter((t) => t.due !== null && t.due < dayKey(at)).length }),
  defineStat({
    id: 'tasks.doneIn', needs: ['tasks'],
    fn: (s, _at, r) => (live(s.tasks.todos as never) as import('./types').Todo[]).filter((t) => t.doneAt !== null && dayKey(t.doneAt) >= r.from && dayKey(t.doneAt) <= r.to).length,
  }),
  defineStat({
    id: 'tasks.remindersDueToday', needs: ['tasks'],
    fn: (s, at) => live(s.tasks.reminders).filter((r) => !isDoneNow(r, dayKey(at)) && dueDate(r, dayKey(at)) === dayKey(at)).length,
  }),
  defineStat({ id: 'tasks.remindersLate', needs: ['tasks'], fn: (s, at) => live(s.tasks.reminders).filter((r) => lateDays(r, dayKey(at)) > 0).length }),
]);
