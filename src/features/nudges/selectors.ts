import { defineStat, registerStats } from '@/lib/stats';
import type { Day } from '@/lib/time';

declare module '@/lib/stats' {
  interface StatMap {
    /** Pings the person opened within 30 minutes, counted for each day, oldest first. Spark reads it. */
    'nudges.answeredDays': { arg: void; value: { day: Day; n: number }[] };
  }
}

registerStats([
  defineStat({
    id: 'nudges.answeredDays',
    needs: ['nudges'],
    daily: false,
    fn: (s) => {
      const by = new Map<Day, number>();
      for (const a of s.nudges.answered ?? []) by.set(a.day, (by.get(a.day) ?? 0) + 1);
      return [...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, n]) => ({ day, n }));
    },
  }),
]);
