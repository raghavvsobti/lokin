/**
 * One home for dates and times (D8). Instants are epoch ms (`Ms`), days are local `YYYY-MM-DD`
 * strings (`Day`), times of day are minutes after local midnight (`Min`), weekday 0 is Monday.
 * Day arithmetic is calendar arithmetic and never adds 86,400,000 ms. Zone maths uses the
 * device zone through `Date` and any other zone through `Intl.DateTimeFormat({ timeZone })`.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

// Type only: settings.ts imports this module, so a value import back would be a cycle.
import type { SettingsData } from './settings';

/** Epoch milliseconds. */
export type Ms = number;
/** One minute in milliseconds. */
export const MIN_MS = 60_000;
/** One calendar day in milliseconds. Only for durations, never for day arithmetic. */
export const DAY_MS = 86_400_000;
/** A local calendar day, `YYYY-MM-DD`. */
export type Day = string;
/** Minutes after local midnight, 0 to 1439. */
export type Min = number;
/** Weekday index, 0 is Monday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** An inclusive run of days. */
export type DayRange = { from: Day; to: Day };

let override: Ms | null = null;

/** The app clock. `set` is for tests and E2E builds only, `set(null)` returns to real time. */
export const clock: { now(): Ms; set(at: Ms | null): void } = {
  now: () => (override ?? Date.now()),
  set: (at) => { override = at; },
};

/** The current instant. Every other module calls this and never `Date.now()`. */
export function now(): Ms {
  return clock.now();
}

// --- zones ---------------------------------------------------------------------------------

/** The settings the active zone depends on (D35). */
export type ZoneSettings = Pick<SettingsData, 'travelTime' | 'homeTz'>;

/** Where `activeTz` reads the zone settings from. `settings.ts` installs the real one when it loads. */
export type ZoneSource = { get(): ZoneSettings; subscribe(onChange: () => void): () => void };

let zoneSource: ZoneSource | null = null;

/**
 * Connect the zone settings. Called once by `settings.ts`, which keeps this module free of a
 * runtime import of settings (settings needs `persisted`, which needs this module). Until it is
 * called, and after `setZoneSource(null)`, the active zone is the phone zone.
 */
export function setZoneSource(source: ZoneSource | null): void {
  zoneSource = source;
}

/** The active zone for given settings: the phone zone, or the home zone when travel time is off. */
export function activeTzOf(s: ZoneSettings): string {
  return !s.travelTime && s.homeTz ? s.homeTz : deviceTz();
}

const subscribeZone = (onChange: () => void): (() => void) => zoneSource?.subscribe(onChange) ?? (() => undefined);

/** The phone's IANA zone, `UTC` when the runtime cannot say. */
export function deviceTz(): string {
  // Asking `Intl` for the zone builds a formatter, which is slow on a phone, and every date on a
  // screen asks. The answer is kept while the phone's offset from UTC stays the same, and checked
  // again once a minute for a move between two zones that share an offset.
  const offset = new Date().getTimezoneOffset();
  const at = Date.now();
  if (zoneKept && zoneKept.intl === Intl.DateTimeFormat && zoneKept.offset === offset && Math.abs(at - zoneKept.at) < ZONE_KEEP_MS) return zoneKept.tz;
  let tz = 'UTC';
  try {
    tz = new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    tz = 'UTC';
  }
  zoneKept = { tz, offset, at, intl: Intl.DateTimeFormat };
  return tz;
}

const ZONE_KEEP_MS = 60_000;
let zoneKept: { tz: string; offset: number; at: number; intl: unknown } | null = null;

/** The zone reminders and day keys use: the phone zone, or the home zone when travel time is off (D35). */
export function activeTz(): string {
  return zoneSource ? activeTzOf(zoneSource.get()) : deviceTz();
}

/** True when this runtime can do `Intl.DateTimeFormat` with a `timeZone` (Hermes may not). */
export function tzSupported(): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: 'UTC' }).format(0);
    return true;
  } catch {
    return false;
  }
}

const formatters = new Map<string, Intl.DateTimeFormat>();
let formatterOwner: unknown = null;

function zoneFormatter(tz: string): Intl.DateTimeFormat {
  if (formatterOwner !== Intl.DateTimeFormat) {
    formatters.clear(); // a replaced Intl (tests, polyfills) must not see formatters of the old one
    formatterOwner = Intl.DateTimeFormat;
  }
  const hit = formatters.get(tz);
  if (hit) return hit;
  let made: Intl.DateTimeFormat;
  try {
    made = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
  } catch {
    throw new Error('TZ_UNSUPPORTED');
  }
  formatters.set(tz, made);
  return made;
}

/** Offset east of UTC, in ms, that `tz` has at instant `at`. */
function offsetAt(at: Ms, tz: string): number {
  if (tz === 'UTC') return 0;
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = zoneFormatter(tz);
  } catch (e) {
    // Hermes without Intl time zones can still answer for the device zone through Date.
    if (tz === deviceTz()) return -new Date(at).getTimezoneOffset() * MIN_MS;
    throw e;
  }
  const parts: Record<string, number> = {};
  for (const p of fmt.formatToParts(at)) if (p.type !== 'literal') parts[p.type] = Number(p.value);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  return asUtc - Math.floor(at / 1000) * 1000;
}

// --- calendar arithmetic -------------------------------------------------------------------

const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const toDay = (ms: Ms): Day => {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};
const utcOf = (d: Day): Ms => {
  const { y, m, d: dd } = parseDay(d);
  const t = new Date(0);
  t.setUTCFullYear(y, m - 1, dd);
  return t.getTime();
};

/** True for a Gregorian leap year. */
export function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/** Days in month `m` (1 to 12) of year `y`. */
export function daysInMonth(y: number, m: number): number {
  return m === 2 ? (isLeap(y) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31;
}

/** True for a real calendar date written `YYYY-MM-DD`. Rejects `2027-02-29`. */
export function isDay(s: unknown): s is Day {
  if (typeof s !== 'string') return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(y, mo);
}

/** Splits a day into year, month (1 to 12) and day of month. Throws on an invalid day. */
export function parseDay(d: Day): { y: number; m: number; d: number } {
  if (!isDay(d)) throw new Error(`INVALID_DAY: ${String(d)}`);
  return { y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)), d: Number(d.slice(8, 10)) };
}

/** Moves a day by `n` calendar days. */
export function addDays(d: Day, n: number): Day {
  return toDay(utcOf(d) + n * DAY_MS);
}

/** Moves a day by `n` months, clamping to the last day of the target month. */
export function addMonths(d: Day, n: number): Day {
  const { y, m, d: dd } = parseDay(d);
  const total = y * 12 + (m - 1) + n;
  const ty = Math.floor(total / 12);
  const tm = (total % 12 + 12) % 12 + 1;
  return `${pad(ty, 4)}-${pad(tm)}-${pad(Math.min(dd, daysInMonth(ty, tm)))}`;
}

/** Whole calendar days from `a` to `b` (b minus a). */
export function diffDays(a: Day, b: Day): number {
  return Math.round((utcOf(b) - utcOf(a)) / DAY_MS);
}

/** Weekday of a day, 0 is Monday. */
export function weekday(d: Day): Weekday {
  return ((new Date(utcOf(d)).getUTCDay() + 6) % 7) as Weekday;
}

/** First day of the week holding `d`. `weekStart` 0 is Monday (default), 6 is Sunday. */
export function startOfWeek(d: Day, weekStart: Weekday = 0): Day {
  return addDays(d, -((weekday(d) - weekStart + 7) % 7));
}

/** The seven days holding `d`. */
export function weekRange(d: Day, weekStart: Weekday = 0): DayRange {
  const from = startOfWeek(d, weekStart);
  return { from, to: addDays(from, 6) };
}

/** First to last day of the month holding `d`. */
export function monthRange(d: Day): DayRange {
  const { y, m } = parseDay(d);
  return { from: `${pad(y, 4)}-${pad(m)}-01`, to: `${pad(y, 4)}-${pad(m)}-${pad(daysInMonth(y, m))}` };
}

/** Every day of an inclusive range, empty when `from` is after `to`. */
export function eachDay(r: DayRange): Day[] {
  const out: Day[] = [];
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** The yearly date for a month and day. Feb 29 falls on Feb 28 or Mar 1 in common years. */
export function yearlyDay(y: number, month: number, day: number, feb29: 'feb28' | 'mar1' = 'feb28'): Day {
  if (month === 2 && day === 29 && !isLeap(y)) return feb29 === 'mar1' ? `${pad(y, 4)}-03-01` : `${pad(y, 4)}-02-28`;
  return `${pad(y, 4)}-${pad(month)}-${pad(Math.min(day, daysInMonth(y, month)))}`;
}

// --- zone maths ----------------------------------------------------------------------------

/** The local day of an instant, in `tz` (default the active zone). */
export function dayKey(at: Ms = now(), tz: string = activeTz()): Day {
  return toDay(at + offsetAt(at, tz));
}

/** Minutes after local midnight of an instant, in `tz` (default the active zone). */
export function minOf(at: Ms, tz: string = activeTz()): Min {
  const local = at + offsetAt(at, tz);
  return Math.floor((((local % DAY_MS) + DAY_MS) % DAY_MS) / MIN_MS);
}

/**
 * The instant a wall clock time happens on a day. A time inside a spring forward gap lands
 * the same distance after the gap (02:30 becomes 03:30). A repeated time takes its first occurrence.
 * Throws `TZ_UNSUPPORTED` when `tz` is not the device zone and Intl has no time zones.
 */
export function atMin(d: Day, min: Min, tz: string = activeTz()): Ms {
  const wallMs = utcOf(d) + min * MIN_MS;
  const before = offsetAt(wallMs - DAY_MS, tz);
  const after = offsetAt(wallMs + DAY_MS, tz);
  const viaBefore = wallMs - before;
  const viaAfter = wallMs - after;
  const okBefore = viaBefore + offsetAt(viaBefore, tz) === wallMs;
  const okAfter = viaAfter + offsetAt(viaAfter, tz) === wallMs;
  if (okBefore && okAfter) return Math.min(viaBefore, viaAfter);
  if (okBefore) return viaBefore;
  if (okAfter) return viaAfter;
  return viaBefore;
}

/** True when `min` is inside the half open window [from, to), which may wrap midnight. */
export function inWindow(min: Min, from: Min, to: Min): boolean {
  if (from === to) return false;
  return from < to ? min >= from && min < to : min >= from || min < to;
}

/** Parses `6:30 am`, `6 PM`, `18:30` and `12:00 am` to minutes. Anything else gives null. */
export function parseClock(text: string): Min | null {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mm = m[2] === undefined ? 0 : Number(m[2]);
  if (mm > 59) return null;
  const mer = m[3]?.toLowerCase();
  if (mer) {
    if (h < 1 || h > 12) return null;
    return ((h % 12) + (mer === 'pm' ? 12 : 0)) * 60 + mm;
  }
  return h > 23 ? null : h * 60 + mm;
}

// --- hooks ---------------------------------------------------------------------------------

/** Runs `fn` whenever the app returns to the foreground. Returns the unsubscribe. */
function onResume(fn: () => void): () => void {
  const sub = AppState.addEventListener('change', (s) => { if (s === 'active') fn(); });
  // Some test renderers return nothing from addEventListener.
  return () => sub?.remove();
}

/** The local day, re-rendering at local midnight, when the app resumes and when the zone changes. */
export function useDayKey(): Day {
  const zone = useSyncExternalStore(subscribeZone, activeTz, activeTz);
  const [day, setDay] = useState<Day>(() => dayKey());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => {
      if (timer) clearTimeout(timer);
      const today = dayKey();
      setDay(today);
      const wait = atMin(addDays(today, 1), 0) + 1000 - now();
      timer = setTimeout(arm, Math.max(1000, wait));
    };
    arm();
    const off = onResume(arm);
    return () => {
      if (timer) clearTimeout(timer);
      off();
    };
  }, [zone]);
  return day;
}

/** The current instant, refreshed every `everyMs` (default one minute) and when the app resumes. */
export function useNow(everyMs: number = MIN_MS): Ms {
  const [at, setAt] = useState<Ms>(() => now());
  useEffect(() => {
    const tick = () => setAt(now());
    const timer = setInterval(tick, everyMs);
    const off = onResume(tick);
    return () => {
      clearInterval(timer);
      off();
    };
  }, [everyMs]);
  return at;
}

/**
 * A record earns Spark only when it was made within a day of the day it is logged for. Backdating
 * a month of calls, water, Zen or gym days at once would otherwise farm Spark.
 */
export const madeNear = (day: Day, createdAt: Ms): boolean => {
  const made = dayKey(createdAt);
  return made >= addDays(day, -1) && made <= addDays(day, 1);
};
