import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';

declare module '@/lib/stats' {
  interface StatMap {
    'alarms.onCount': { arg: void; value: number };
    'brief.reviewedNights': { arg: import('@/lib/time').DayRange; value: number };
  }
}

registerStats([
  defineStat({ id: 'alarms.onCount', needs: ['alarms'], daily: false, fn: (s) => live(s.alarms.alarms).filter((a) => a.on).length }),
  // Nights the user opened the night Brief and tapped Log off.
  defineStat({
    id: 'brief.reviewedNights', needs: ['today'],
    fn: (s, _at, r) => new Set(s.today.briefLogs.filter((l) => l.deletedAt === null && l.part === 'night' && l.day >= r.from && l.day <= r.to).map((l) => l.day)).size,
  }),
]);
