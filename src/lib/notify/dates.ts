/**
 * Private date math for the notify engine. Instants are epoch ms, days are
 * local `YYYY-MM-DD` strings, times of day are minutes after local midnight,
 * and weekday 0 is Monday (D8, D36).
 *
 * TODO(consolidate): F3 `src/lib/time.ts` owns all of this. Replace this file
 * with imports from it once it lands, then delete it.
 */

/** Epoch milliseconds. */
export type Ms = number;
/** A local day, `YYYY-MM-DD`. */
export type Day = string;
/** Minutes after local midnight. */
export type Min = number;
/** 0 is Monday, 6 is Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** One day in milliseconds. */
export const DAY_MS = 86_400_000;
/** One minute in milliseconds. */
export const MIN_MS = 60_000;

type Wall = { y: number; m: number; d: number; h: number; mi: number };

const formats = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string): Intl.DateTimeFormat {
  let f = formats.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    formats.set(tz, f);
  }
  return f;
}

/** The wall clock reading of an instant in a zone. */
export function wallOf(at: Ms, tz: string): Wall {
  const out: Record<string, number> = {};
  for (const p of formatter(tz).formatToParts(at)) if (p.type !== 'literal') out[p.type] = Number(p.value);
  return { y: out.year, m: out.month, d: out.day, h: out.hour % 24, mi: out.minute };
}

/** Zone offset in ms (local minus UTC) at an instant. */
function offsetAt(at: Ms, tz: string): number {
  const w = wallOf(at, tz);
  return Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi) - Math.floor(at / MIN_MS) * MIN_MS;
}

const pad = (n: number, len = 2) => String(n).padStart(len, '0');

/** The local day of an instant. */
export function dayOf(at: Ms, tz: string): Day {
  const w = wallOf(at, tz);
  return `${pad(w.y, 4)}-${pad(w.m)}-${pad(w.d)}`;
}

/** Minutes after local midnight of an instant. */
export function minOf(at: Ms, tz: string): Min {
  const w = wallOf(at, tz);
  return w.h * 60 + w.mi;
}

/** Split a day into numbers. */
export function parseDay(day: Day): { y: number; m: number; d: number } {
  const [y, m, d] = day.split('-').map(Number);
  return { y, m, d };
}

/** The day `n` days after `day` (n may be negative). */
export function addDays(day: Day, n: number): Day {
  const { y, m, d } = parseDay(day);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Whole days from `a` to `b`. */
export function diffDays(a: Day, b: Day): number {
  const pa = parseDay(a);
  const pb = parseDay(b);
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / DAY_MS);
}

/** 0 is Monday. */
export function weekdayOf(day: Day): Weekday {
  const { y, m, d } = parseDay(day);
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) as Weekday;
}

/** True for a leap year. */
export function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/** Days in month `m` (1 to 12) of year `y`. */
export function daysInMonth(y: number, m: number): number {
  return [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
}

/**
 * The instant of local `min` on `day` in `tz`. A time that does not exist
 * (spring forward) lands after the gap. A time that happens twice (fall back)
 * picks the first.
 */
export function atMin(day: Day, min: Min, tz: string): Ms {
  const { y, m, d } = parseDay(day);
  const naive = Date.UTC(y, m - 1, d, 0, min);
  const before = naive - offsetAt(naive - DAY_MS, tz);
  const after = naive - offsetAt(naive + DAY_MS, tz);
  const matches = (t: Ms) => dayOf(t, tz) === day && minOf(t, tz) === min;
  const valid = [before, after].filter(matches);
  return valid.length ? Math.min(...valid) : before;
}

/** The days from `from` to `to`, both included. */
export function eachDay(from: Day, to: Day): Day[] {
  const out: Day[] = [];
  for (let n = diffDays(from, to), i = 0; i <= n; i += 1) out.push(addDays(from, i));
  return out;
}

/** True when `min` is inside the half open window `[from, to)`, which may span midnight. Equal ends are empty. */
export function inWindow(min: Min, from: Min, to: Min): boolean {
  if (from === to) return false;
  return from < to ? min >= from && min < to : min >= from || min < to;
}

/** A short 12 hour clock like `9:40 pm`, for the deprecated `when` field. */
export function clock12(at: Ms, tz: string): string {
  const m = minOf(at, tz);
  const h = Math.floor(m / 60);
  return `${h % 12 === 0 ? 12 : h % 12}:${pad(m % 60)} ${h < 12 ? 'am' : 'pm'}`;
}
