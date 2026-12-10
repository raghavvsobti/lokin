import { now } from '@/lib/time';
/** Date helpers shared by the Today stack. Days are local 'YYYY-MM-DD' keys. */

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const WD_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export const WD_LETTER = ['M', 'T', 'W', 'T', 'F', 'S', 'S'] as const;
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

const pad = (n: number) => String(n).padStart(2, '0');

export function dayKey(d: Date = new Date(now())): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(k: string, n: number): string {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export const today = () => dayKey();

/** Monday-first weekday index, 0..6. */
export function wd(k: string): number {
  return (fromKey(k).getDay() + 6) % 7;
}

/** Whole days from a to b. */
export function diffDays(a: string, b: string): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86400000);
}

/** 'Tuesday, 8 December' */
export function longDate(k: string): string {
  const d = fromKey(k);
  return `${WEEKDAYS[wd(k)]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** '15 November' */
export function dayMonth(k: string): string {
  const d = fromKey(k);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** 'Today', 'Tomorrow', 'Sun 13', or '26 Dec' further out. */
export function shortDue(k: string, now = today()): string {
  const n = diffDays(now, k);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  const d = fromKey(k);
  if (n > 1 && n < 31) return `${WD_SHORT[wd(k)]} ${d.getDate()}`;
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

/** 'Sunday' within a week, else '13 December'. */
export function dueWord(k: string, now = today()): string {
  const n = diffDays(now, k);
  if (n === 0) return 'today';
  if (n === 1) return 'tomorrow';
  if (n > 1 && n < 7) return WEEKDAYS[wd(k)];
  return dayMonth(k);
}

/* ---------- time of day, in minutes after midnight ---------- */

/** 420 -> '7:00 am' */
export function fmtTime(m: number): string {
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${pad(m % 60)} ${h < 12 ? 'am' : 'pm'}`;
}

/** 1200 -> '8 pm', 570 -> '9:30 am' */
export function fmtTimeShort(m: number): string {
  const h = Math.floor(m / 60) % 24;
  const min = m % 60;
  return `${h % 12 || 12}${min ? `:${pad(min)}` : ''} ${h < 12 ? 'am' : 'pm'}`;
}

/** 7:00 with no am/pm, for sentences. */
export function fmtClock(m: number): string {
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${pad(m % 60)}`;
}

export const nowMinutes = () => {
  const d = new Date(now());
  return d.getHours() * 60 + d.getMinutes();
};

/* ---------- weekday sets (Monday first) ---------- */

export type Days = boolean[];
export const EVERY_DAY: Days = [true, true, true, true, true, true, true];

/** 'Every day', 'Monday to Saturday', 'Weekends', 'Mon, Wed, Fri'. */
export function daysText(d: Days): string {
  const on = d.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
  if (on.length === 7) return 'Every day';
  if (on.length === 0) return 'Off';
  if (on.length === 2 && on[0] === 5 && on[1] === 6) return 'Weekends';
  const run = on.every((v, i) => i === 0 || v === on[i - 1] + 1);
  if (run && on.length > 2) return `${WEEKDAYS[on[0]]} to ${WEEKDAYS[on[on.length - 1]]}`;
  if (on.length === 1) return `${WEEKDAYS[on[0]]}s`;
  return on.map((i) => WD_SHORT[i]).join(', ');
}

/** '6 days a week' style summary used under day pickers. */
export function daysCount(d: Days): string {
  const n = d.filter(Boolean).length;
  if (n === 7) return 'Every day';
  return `${n} ${n === 1 ? 'day' : 'days'} a week`;
}

/** 'Sundays rest', 'Saturdays and Sundays rest', '' when every day. */
export function restText(d: Days): string {
  const off = d.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
  if (!off.length) return '';
  const names = off.map((i) => `${WEEKDAYS[i]}s`);
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${list} rest`;
}

/** Cells for a Monday-first month grid: leading nulls, then day keys. */
export function monthCells(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let i = 1; i <= count; i++) cells.push(dayKey(new Date(year, month, i)));
  return cells;
}

/** Keys Monday..Sunday of the week holding k. */
export function weekOf(k: string): string[] {
  const start = addDays(k, -wd(k));
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}
