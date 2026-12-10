import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';
import { bestOf, markOf, pendingCount, sessionsOf, streakOf } from './logic';
import './store';

declare module '@/lib/stats' {
  interface StatMap {
    'manifest.streak': { arg: void; value: number };
    'manifest.best': { arg: void; value: number };
    'manifest.doneToday': { arg: void; value: number };
    'manifest.leftToday': { arg: void; value: number };
    'manifest.count': { arg: void; value: number };
    'manifest.pictureCount': { arg: void; value: number };
  }
}

registerStats([
  defineStat({
    id: 'manifest.streak',
    needs: ['manifest'],
    fn: (s, at) => {
      const { lit, items } = s.manifest;
      return lit.length === 0 && items.length === 0 ? null : streakOf(lit, dayKey(at));
    },
  }),
  defineStat({
    id: 'manifest.best',
    needs: ['manifest'],
    daily: false,
    fn: (s) => (s.manifest.lit.length === 0 ? null : bestOf(s.manifest.lit)),
  }),
  defineStat({
    id: 'manifest.doneToday',
    needs: ['manifest'],
    fn: (s, at) => {
      const day = dayKey(at);
      const all = sessionsOf(s.manifest.items, day);
      return all.length === 0 ? null : all.filter((x) => markOf(s.manifest.marks, day, x.slot.id).done).length;
    },
  }),
  defineStat({
    id: 'manifest.leftToday',
    needs: ['manifest'],
    fn: (s, at) => {
      const day = dayKey(at);
      return sessionsOf(s.manifest.items, day).length === 0 ? null : pendingCount(s.manifest.items, s.manifest.marks, day);
    },
  }),
  defineStat({
    id: 'manifest.count',
    needs: ['manifest'],
    daily: false,
    fn: (s) => {
      const n = s.manifest.items.filter((m) => m.deletedAt === null && m.cameTrueAt === null).length;
      return n === 0 ? null : n;
    },
  }),
  defineStat({
    id: 'manifest.pictureCount',
    needs: ['manifest'],
    daily: false,
    fn: (s) => {
      const n = s.manifest.pictures.filter((p) => p.deletedAt === null).length;
      return n === 0 ? null : n;
    },
  }),
]);
