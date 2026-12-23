import { persisted } from '@/lib/store';
import { addDays, dayKey, type Day, type Ms } from '@/lib/time';

import { usageRun, withDay } from './logic';

/** The days Betterish was opened, to count a run of days in a row. */
export type UsageData = { days: Day[]; best: number; total: number };

declare module '@/lib/store' {
  interface StoreDataMap {
    usage: UsageData;
  }
}

export const empty = (): UsageData => ({ days: [], best: 0, total: 0 });

/** Sample: opened every day for 24 days, with a best of 31 from an older run. */
export const seed = (at: Ms): UsageData => {
  const today = dayKey(at);
  return { days: Array.from({ length: 24 }, (_, i) => addDays(today, i - 23)), best: 31, total: 96 };
};

export const useUsage = persisted('usage', {
  version: 2,
  empty,
  seed,
  sync: 'doc',
  actions: (set) => ({
    /** Mark a day as opened. Does nothing when it is already marked. */
    mark: (day: Day) => set((s) => {
      const days = withDay(s.days, day);
      if (days === s.days) return s;
      const u = usageRun(days, day, s.best, s.total);
      return { days: [...days], best: u.best, total: Math.max(s.total + 1, u.total) };
    }),
  }),
});
