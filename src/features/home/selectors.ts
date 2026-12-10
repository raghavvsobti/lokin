import { defineStat, registerStats } from '@/lib/stats';
import { live } from '@/lib/record';
import { dayKey, diffDays, type Day } from '@/lib/time';
import { nextDue } from './logic';
import type { Chore, ChoreKind } from './store';

/** A chore that is due, with how far away. `inDays` is negative when overdue. */
export type DueChore = { choreId: string; name: string; inDays: number };
/** A PUC, insurance or service chore, for the Car check screen. */
export type CarPaper = { choreId: string; kind: ChoreKind; name: string; due: Day };

declare module '@/lib/stats' {
  interface StatMap {
    'home.choresDue': { arg: number; value: DueChore[] };
    'home.carPapers': { arg: void; value: CarPaper[] };
  }
}

type Data = { chores: Chore[] };

registerStats([
  defineStat({
    id: 'home.choresDue',
    needs: ['home'],
    fn: (s, at, days) => {
      const today = dayKey(at);
      return live(((s.home as Data | undefined)?.chores ?? []))
        .map((c) => ({ choreId: c.id, name: c.name, inDays: diffDays(today, nextDue(c)) }))
        .filter((c) => c.inDays <= days)
        .sort((a, b) => a.inDays - b.inDays);
    },
  }),
  defineStat({
    id: 'home.carPapers',
    needs: ['home'],
    daily: false,
    fn: (s) =>
      live(((s.home as Data | undefined)?.chores ?? []))
        .filter((c) => c.for === 'Car' && c.kind !== 'other')
        .map((c) => ({ choreId: c.id, kind: c.kind, name: c.name, due: nextDue(c) }))
        .sort((a, b) => (a.due < b.due ? -1 : 1)),
  }),
]);
