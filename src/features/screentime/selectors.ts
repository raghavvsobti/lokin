import './store';
import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { addDays, dayKey } from '@/lib/time';

declare module '@/lib/stats' {
  interface StatMap {
    'screentime.today': { arg: void; value: number };
    'screentime.diffYesterday': { arg: void; value: number };
    'screentime.avgPerDay': { arg: number; value: number };
  }
}

const minutes = (rows: readonly { day: string; ms: number }[], day: string) => Math.round(rows.filter((r) => r.day === day).reduce((a, r) => a + r.ms, 0) / 60000);

// Honest: with no stored usage these are null, never 0. P3 fills the usage rows.
registerStats([
  defineStat({
    id: 'screentime.today',
    needs: ['screentime'],
    fn: (s, at) => {
      const rows = live(s.screentime.usage).filter((r) => r.day === dayKey(at));
      return rows.length ? minutes(rows, dayKey(at)) : null;
    },
  }),
  defineStat({
    id: 'screentime.diffYesterday',
    needs: ['screentime'],
    fn: (s, at) => {
      const rows = live(s.screentime.usage);
      const today = dayKey(at);
      const y = addDays(today, -1);
      return rows.some((r) => r.day === today) && rows.some((r) => r.day === y) ? minutes(rows, today) - minutes(rows, y) : null;
    },
  }),
  // Mean daily total over the last n days that have data. Fewer than 3 such days is no data.
  defineStat({
    id: 'screentime.avgPerDay',
    needs: ['screentime'],
    fn: (s, at, n) => {
      const rows = live(s.screentime.usage);
      const today = dayKey(at);
      const days = new Set(rows.filter((r) => r.day <= today && r.day > addDays(today, -n)).map((r) => r.day));
      if (days.size < 3) return null;
      return Math.round([...days].reduce((a, d) => a + minutes(rows, d), 0) / days.size);
    },
  }),
]);
