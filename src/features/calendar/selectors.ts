import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { activeTz, addDays, dayKey, minOf, parseDay, type Day, type Min } from '@/lib/time';
import { fastDaysInMonth, placeFor } from './fasts';
import { occurrencesInRange } from './occur';
import type { CalEvent, CalendarData, EventKind, Have } from './store';

/** One occurrence of an event on a day. */
export type EventOn = { eventId: string; kind: EventKind; title: string; day: Day; time: Min | null; tz: string | null; vaultDocId: string | null };
export type FastOn = { ruleId: string; name: string; have: Have; confirmed: boolean };

declare module '@/lib/stats' {
  interface StatMap {
    /** The next plan from today on (today counts until its time has passed). */
    'calendar.nextEvent': { arg: void; value: EventOn };
    'calendar.eventsOn': { arg: Day; value: EventOn[] };
    'calendar.holidaysOn': { arg: Day; value: EventOn[] };
    'calendar.isDayOff': { arg: Day; value: boolean };
    /** The fast on a day, with what the user has. Water, Glow meals and Medicine read it. */
    'calendar.fastOn': { arg: Day; value: FastOn };
  }
}

const on = (e: CalEvent, day: Day): EventOn => ({ eventId: e.id, kind: e.kind, title: e.title, day, time: e.time, tz: e.tz, vaultDocId: e.vaultDocId });
const order = (a: EventOn, b: EventOn) => (a.day === b.day ? (a.time ?? -1) - (b.time ?? -1) : a.day < b.day ? -1 : 1);

export function eventsOn(s: CalendarData, day: Day): EventOn[] {
  return live(s.events).flatMap((e) => occurrencesInRange(e, day, day).map((d) => on(e, d))).sort(order);
}

/** Occurrences inside a range, oldest first. */
export function eventsIn(s: CalendarData, from: Day, to: Day): EventOn[] {
  return live(s.events).flatMap((e) => occurrencesInRange(e, from, to).map((d) => on(e, d))).sort(order);
}

/** The fast on `day`, if any rule falls on it. */
export function fastOn(s: CalendarData, day: Day, tz: string = activeTz()): FastOn | null {
  const { y, m } = parseDay(day);
  const place = placeFor(tz);
  for (const r of live(s.fasts)) {
    const hit = fastDaysInMonth(r, s.fastDates, y, m, place).find((f) => f.date === day);
    if (hit) return { ruleId: r.id, name: r.name, have: r.have, confirmed: hit.confirmed };
  }
  return null;
}

registerStats([
  defineStat({
    id: 'calendar.nextEvent',
    needs: ['calendar'],
    fn: (s, at) => {
      const today = dayKey(at);
      const found = eventsIn(s.calendar, today, addDays(today, 366));
      return found.find((e) => e.day > today || e.time == null || e.time >= minOf(at)) ?? null;
    },
  }),
  defineStat({ id: 'calendar.eventsOn', needs: ['calendar'], fn: (s, _at, d) => eventsOn(s.calendar, d) }),
  defineStat({ id: 'calendar.holidaysOn', needs: ['calendar'], fn: (s, _at, d) => eventsOn(s.calendar, d).filter((e) => e.kind === 'Day off') }),
  defineStat({ id: 'calendar.isDayOff', needs: ['calendar'], fn: (s, _at, d) => eventsOn(s.calendar, d).some((e) => e.kind === 'Day off') }),
  defineStat({ id: 'calendar.fastOn', needs: ['calendar'], fn: (s, _at, d) => fastOn(s.calendar, d) }),
]);
