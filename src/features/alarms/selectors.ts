import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';

declare module '@/lib/stats' {
  interface StatMap {
    'alarms.onCount': { arg: void; value: number };
    /** Whether a live alarm has this label (any case). QuickAdd and Onboarding ask before adding a second. */
    'alarms.hasLabel': { arg: string; value: boolean };
    'brief.reviewedNights': { arg: import('@/lib/time').DayRange; value: number };
  }
}

registerStats([
  defineStat({ id: 'alarms.onCount', needs: ['alarms'], daily: false, fn: (s) => live(s.alarms.alarms).filter((a) => a.on).length }),
  defineStat({ id: 'alarms.hasLabel', needs: ['alarms'], daily: false, fn: (s, _at, label) => live(s.alarms.alarms).some((a) => a.label.trim().toLowerCase() === label.trim().toLowerCase()) }),
  // Nights the user opened the night Brief and tapped Log off.
  defineStat({
    id: 'brief.reviewedNights', needs: ['today'],
    fn: (s, _at, r) => new Set(s.today.briefLogs.filter((l) => l.deletedAt === null && l.part === 'night' && l.day >= r.from && l.day <= r.to).map((l) => l.day)).size,
  }),
]);
