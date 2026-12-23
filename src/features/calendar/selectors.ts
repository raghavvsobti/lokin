import { live } from '@/lib/record';
import { defineStat, registerStats } from '@/lib/stats';
import { activeTz, addDays, dayKey, minOf, parseDay, type Day, type Min } from '@/lib/time';
import { fastDaysInMonth, placeFor } from './fasts';
import { holidaysIn, type Holiday } from './holidays';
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
    /** What makes a day special: a fast, a day off or a public holiday where you are. Null on a plain day. */
    'calendar.dayKind': { arg: Day; value: DayKind };
    /** Holidays and festivals on a day, by name. Hidden lists are left out. */
    'calendar.festivalsOn': { arg: Day; value: string[] };
    'calendar.isDayOff': { arg: Day; value: boolean };
    /** The fast on a day, with what the user has. Water, Glow meals and Medicine read it. */
    'calendar.fastOn': { arg: Day; value: FastOn };
  }
}

export type DayKind = { mode: 'Fasting' | 'Holiday'; why: string; have?: Have };

/** Indian festivals most offices close for. The others are named, and the day stays a normal one. */
const INDIA_OFF = /^(Republic Day|Holi|Independence Day|Gandhi Jayanti|Dussehra|Diwali|Christmas)$/;

/** Is this public holiday a day off for someone in this time zone? */
const offHere = (h: Holiday, tz: string): boolean => (h.kind === 'uae' ? tz === 'Asia/Dubai' : /^Asia\/(Kolkata|Calcutta)$/.test(tz) && INDIA_OFF.test(h.name));

/** A fast comes first: it changes what you eat and drink. Then your own day off, then a public holiday. */
export function dayKindOn(s: CalendarData, day: Day, tz: string = activeTz()): DayKind | null {
  const fast = fastOn(s, day, tz);
  if (fast) return { mode: 'Fasting', why: fast.name, have: fast.have };
  const off = eventsOn(s, day).find((e) => e.kind === 'Day off');
  if (off) return { mode: 'Holiday', why: off.title };
  const pub = holidaysIn(day, day, s.hideHolidays ?? []).find((h) => offHere(h, tz));
  return pub ? { mode: 'Holiday', why: pub.name } : null;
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
  defineStat({ id: 'calendar.dayKind', needs: ['calendar'], fn: (s, _at, d) => dayKindOn(s.calendar, d) }),
  defineStat({ id: 'calendar.festivalsOn', needs: ['calendar'], fn: (s, _at, d) => [...new Set(holidaysIn(d, d, s.calendar.hideHolidays ?? []).map((h) => h.name))] }),
  defineStat({ id: 'calendar.isDayOff', needs: ['calendar'], fn: (s, _at, d) => eventsOn(s.calendar, d).some((e) => e.kind === 'Day off') }),
  defineStat({ id: 'calendar.fastOn', needs: ['calendar'], fn: (s, _at, d) => fastOn(s.calendar, d) }),
]);
