import { registerPlanner, type PingRequest } from '@/lib/notify';
import { live } from '@/lib/record';
import { activeTz, addDays, atMin, dayKey, type Day, type Ms } from '@/lib/time';
import { fastSub, nextFastDays, placeFor } from './fasts';
import { fmtTime, longDay } from './format';
import { occurrencesInRange } from './occur';
import type { CalendarData, CalEvent, FastRule } from './store';

/** At most this many calendar pings are scheduled at once, nearest first (SQUAD EventAdd 8). */
export const CALENDAR_CAP = 40;

/** How many occurrences of a repeating event get a ping. */
export const OCCURRENCES: Record<CalEvent['repeat'], number> = { Never: 1, 'Every day': 14, 'Every week': 8, 'Every month': 6, 'Every year': 3 };
/** How far ahead to look for them, in days. */
const HORIZON: Record<CalEvent['repeat'], number> = { Never: 0, 'Every day': 40, 'Every week': 70, 'Every month': 200, 'Every year': 1200 };

const NINE = 9 * 60;
const EVENING = 20 * 60;
const MORNING = 8 * 60;
export const FAST_EVENING = EVENING;

/** The moment a reminder rings for one occurrence, or null when the event has no reminder. */
export function reminderMoment(e: Pick<CalEvent, 'remind' | 'time' | 'tz'>, day: Day, tz: string = activeTz()): Ms | null {
  const zone = e.tz ?? tz;
  switch (e.remind) {
    case 'At the time': return atMin(day, e.time ?? NINE, zone);
    case '1 hour before': return atMin(day, e.time ?? NINE, zone) - 3600_000;
    case 'Evening before': return atMin(addDays(day, -1), EVENING, tz);
    case 'Morning of': return atMin(day, MORNING, tz);
    default: return null;
  }
}

/** True when the reminder for the first occurrence is already in the past (the note under the row). */
export function firstReminderPassed(e: Pick<CalEvent, 'remind' | 'time' | 'tz' | 'date'>, at: Ms): boolean {
  const m = e.remind === 'None' ? null : reminderMoment(e, e.date);
  return m != null && m <= at;
}

const body = (e: CalEvent, day: Day): string => `${longDay(day)}${e.time != null ? `, ${fmtTime(e.time)}` : ''}`;

/**
 * Reminder pings for one event: the next occurrences whose reminder is still ahead, as `once`
 * requests of kind `calendar` (14 for daily, 8 weekly, 6 monthly, 3 yearly, 1 for a single event).
 * `on: false` is the Pings switch off. The engine drops those too.
 */
export function planPings(e: CalEvent, at: Ms, opts: { on?: boolean } = {}): PingRequest[] {
  if (opts.on === false || e.deletedAt !== null || e.remind === 'None' || !e.title.trim()) return [];
  const today = dayKey(at);
  const from = e.repeat === 'Never' ? e.date : [e.date, addDays(today, -1)].sort()[1]!;
  const days = occurrencesInRange(e, from, e.repeat === 'Never' ? e.date : addDays(today, HORIZON[e.repeat]));
  const out: PingRequest[] = [];
  for (const day of days) {
    const when = reminderMoment(e, day);
    if (when == null || when <= at) continue;
    out.push({ key: `calendar:${e.id}:${day}`, kind: 'calendar', ownerId: e.id, when: { type: 'once', at: when }, title: e.title, body: body(e, day), to: 'Calendar' });
    if (out.length >= OCCURRENCES[e.repeat]) break;
  }
  return out;
}

/** The evening before ping for each of the next three fast days of a rule that has Remind me on. */
export function planFastPings(r: FastRule, data: Pick<CalendarData, 'fastDates'>, at: Ms, opts: { on?: boolean } = {}): PingRequest[] {
  if (opts.on === false || r.deletedAt !== null || !r.remind) return [];
  const place = placeFor();
  const out: PingRequest[] = [];
  for (const f of nextFastDays(r, data.fastDates, addDays(dayKey(at), 1), 6, place)) {
    const when = atMin(addDays(f.date, -1), FAST_EVENING, place.tz);
    if (when <= at) continue;
    out.push({
      key: `calendar:fast:${r.id}:${f.raw}`, kind: 'calendar', ownerId: r.id, when: { type: 'once', at: when },
      title: `${r.name} tomorrow`, body: `${fastSub(r)}.`, to: 'Fast', params: { id: r.id, raw: f.raw },
    });
    if (out.length >= 3) break;
  }
  return out;
}

/** Every calendar ping, nearest first, at most `CALENDAR_CAP` (SQUAD-EventAdd-15). */
export function planCalendar(data: CalendarData, at: Ms, opts: { on?: boolean } = {}): PingRequest[] {
  const all = [
    ...live(data.events).flatMap((e) => planPings(e, at, opts)),
    ...live(data.fasts).flatMap((r) => planFastPings(r, data, at, opts)),
  ];
  const time = (r: PingRequest) => (r.when.type === 'once' ? r.when.at : 0);
  return all.sort((a, b) => time(a) - time(b) || (a.key < b.key ? -1 : 1)).slice(0, CALENDAR_CAP);
}

registerPlanner('calendar', ['calendar'], (snap, at) => planCalendar(snap.calendar as CalendarData, at));
