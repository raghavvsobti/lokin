import { defineStat, registerStats } from '@/lib/stats';
import { dayKey, type Day, type Ms } from '@/lib/time';

import { daysLeft, live, missedDoses, progressOf, currentMeds, scheduledMeds, sectionOf } from './logic';
import type { Med } from './store';

export type DueSlot = { medId: string; name: string; planned: number; taken: number };

declare module '@/lib/stats' {
  interface StatMap {
    'medicine.dueToday': { arg: void; value: DueSlot[] };
    'medicine.missed': { arg: { from: Day; to: Day }; value: { medId: string; name: string; n: number }[] };
    'medicine.low': { arg: void; value: Med[] };
    'medicine.expiring': { arg: number; value: Med[] };
    'medicine.current': { arg: void; value: Med[] };
    'medicine.withFood': { arg: void; value: Med[] };
    'medicine.count': { arg: void; value: number };
    'medicine.scheduled': { arg: void; value: Med[] };
  }
}

registerStats([
  defineStat({
    id: 'medicine.dueToday', needs: ['medicine'],
    fn: (s, at) => {
      const today = dayKey(at);
      return live(s.medicine.meds).filter((m) => m.remindTimes.length > 0).map((m) => ({ ...progressOf(m, s.medicine.doses, today), medId: m.id, name: m.name }))
        .filter((p) => !p.done).map(({ medId, name, planned, taken }) => ({ medId, name, planned, taken }));
    },
  }),
  defineStat({ id: 'medicine.missed', needs: ['medicine'], daily: false, fn: (s, at, r) => missedDoses(s.medicine.meds, s.medicine.doses, r.from, r.to, dayKey(at)) }),
  defineStat({ id: 'medicine.low', needs: ['medicine'], fn: (s, at) => live(s.medicine.meds).filter((m) => sectionOf(m, dayKey(at)) !== 'fine') }),
  defineStat({
    id: 'medicine.expiring', needs: ['medicine'],
    fn: (s, at, days) => live(s.medicine.meds).filter((m) => { const d = daysLeft(m, dayKey(at)); return d !== null && d <= days; }),
  }),
  defineStat({ id: 'medicine.current', needs: ['medicine'], fn: (s, at: Ms) => currentMeds(s.medicine.meds, s.medicine.doses, at) }),
  defineStat({ id: 'medicine.withFood', needs: ['medicine'], fn: (s) => live(s.medicine.meds).filter((m) => m.food === 'With food' && m.remindTimes.length > 0) }),
  defineStat({ id: 'medicine.scheduled', needs: ['medicine'], fn: (s, at) => scheduledMeds(s.medicine.meds, dayKey(at)) }),
  defineStat({ id: 'medicine.count', needs: ['medicine'], daily: false, fn: (s) => live(s.medicine.meds).length }),
]);

