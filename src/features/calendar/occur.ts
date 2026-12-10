import { activeTz, addDays, atMin, daysInMonth, diffDays, minOf, parseDay, weekday, yearlyDay, type Day, type Ms } from '@/lib/time';
import { formatTime } from '@/lib/format';
import { cityOfZone } from '@/features/squad/zones';
import type { CalEvent } from './store';

/** The slice of an event that decides which days it falls on. */
export type Recurring = Pick<CalEvent, 'date' | 'repeat' | 'exdates'>;

const pad = (n: number) => String(n).padStart(2, '0');
const key = (y: number, m: number, d: number): Day => `${y}-${pad(m)}-${pad(d)}`;

/**
 * The days an event falls on inside `[from, to]`, oldest first. Honours `exdates`.
 * A monthly event on the 29th to 31st moves to the last day of shorter months.
 * A yearly event on 29 February falls on 28 February in common years.
 */
export function occurrencesInRange(e: Recurring, from: Day, to: Day): Day[] {
  if (to < from) return [];
  const skip = new Set(e.exdates);
  const start = e.date;
  const out: Day[] = [];
  const add = (d: Day) => {
    if (d >= start && d >= from && d <= to && !skip.has(d)) out.push(d);
  };
  switch (e.repeat) {
    case 'Never':
      add(start);
      break;
    case 'Every day': {
      const first = start > from ? start : from;
      for (let d = first, guard = 0; d <= to && guard < 4000; d = addDays(d, 1), guard++) add(d);
      break;
    }
    case 'Every week': {
      const first = start > from ? start : from;
      const gap = ((diffDays(start, first) % 7) + 7) % 7;
      for (let d = addDays(first, gap === 0 ? 0 : 7 - gap), guard = 0; d <= to && guard < 1000; d = addDays(d, 7), guard++) add(d);
      break;
    }
    case 'Every month': {
      const s = parseDay(start);
      const a = parseDay(from);
      const b = parseDay(to);
      for (let y = a.y, m = a.m; y < b.y || (y === b.y && m <= b.m); m === 12 ? ((y += 1), (m = 1)) : (m += 1)) add(key(y, m, Math.min(s.d, daysInMonth(y, m))));
      break;
    }
    case 'Every year': {
      const s = parseDay(start);
      for (let y = parseDay(from).y; y <= parseDay(to).y; y++) add(yearlyDay(y, s.m, s.d, 'feb28'));
      break;
    }
  }
  return out;
}

/** Days of an event inside one month. `m` is 0 based like JavaScript dates. For readers that still count months that way. */
export function eventDaysInMonth(e: Recurring, y: number, m: number): Day[] {
  const first = key(y, m + 1, 1);
  return occurrencesInRange(e, first, key(y, m + 1, daysInMonth(y, m + 1)));
}

/** The instant an occurrence starts, or null for an all day event. A floating event uses the phone zone. */
export function occurrenceInstant(e: Pick<CalEvent, 'time' | 'tz'>, day: Day, tz: string = activeTz()): Ms | null {
  return e.time == null ? null : atMin(day, e.time, e.tz ?? tz);
}

/** The time to show on a row. For an event set in another zone: the phone's time, with the original in `sub`. */
export function displayTime(e: Pick<CalEvent, 'time' | 'tz'>, day: Day, phoneTz: string = activeTz()): { time: string; sub?: string } | null {
  if (e.time == null) return null;
  if (!e.tz || e.tz === phoneTz) return { time: formatTime(e.time) };
  const at = atMin(day, e.time, e.tz);
  return { time: formatTime(minOf(at, phoneTz)), sub: `${formatTime(e.time)} ${cityOfZone(e.tz)} time` };
}

/** 0 to 6, Monday first, of an occurrence day. */
export const dayOfWeek = weekday;
