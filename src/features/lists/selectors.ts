import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { diffDays, type Day } from '@/lib/time';
import { dayKey } from '@/lib/time';
import { isUpcoming, tripUnpacked, type Trip } from './store';

export type TripSummary = { id: string; place: string; from: Day; to: Day; inDays: number; unpacked: number };

declare module '@/lib/stats' {
  interface StatMap {
    'lists.toBuy': { arg: void; value: number };
    'lists.wishes': { arg: void; value: number };
    'lists.onList': { arg: string; value: boolean };
    'trips.upcoming': { arg: void; value: TripSummary[] };
    'trips.unpacked': { arg: void; value: number };
    'trips.next': { arg: void; value: { tripId: string; inDays: number } };
  }
}

/** Trips that have not ended, soonest first. */
export function upcomingTrips(trips: readonly Trip[], today: Day): TripSummary[] {
  return live(trips)
    .filter((t) => isUpcoming(t, today))
    .map((t) => ({ id: t.id, place: t.place, from: t.from, to: t.to, inDays: Math.max(0, diffDays(today, t.from)), unpacked: tripUnpacked(t) }))
    .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
}

registerStats([
  defineStat({ id: 'lists.toBuy', needs: ['lists'], daily: false, fn: (s) => live(s.lists.shop).filter((i) => !i.done).length }),
  defineStat({ id: 'lists.wishes', needs: ['lists'], daily: false, fn: (s) => live(s.lists.wish).length }),
  defineStat({ id: 'lists.onList', needs: ['lists'], daily: false, fn: (s, _at, id) => live(s.lists.shop).some((i) => i.sourceId === id && !i.done) }),
  defineStat({ id: 'trips.upcoming', needs: ['lists'], fn: (s, at) => upcomingTrips(s.lists.trips, dayKey(at)) }),
  defineStat({ id: 'trips.unpacked', needs: ['lists'], fn: (s, at) => upcomingTrips(s.lists.trips, dayKey(at)).reduce((n, t) => n + t.unpacked, 0) }),
  defineStat({
    id: 'trips.next',
    needs: ['lists'],
    fn: (s, at) => {
      const t = upcomingTrips(s.lists.trips, dayKey(at))[0];
      return t ? { tripId: t.id, inDays: t.inDays } : null;
    },
  }),
]);
