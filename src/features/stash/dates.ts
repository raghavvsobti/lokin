/** Date helpers shared by the Stash screens. Dates are stored as ISO strings. */

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const DAY = 86_400_000;

/** Midnight of the given date, local time. */
export function startOfDay(d: Date | string) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Whole days from today to the date (negative when past). */
export function daysUntil(iso: string, now = new Date()) {
  return Math.round((startOfDay(iso).getTime() - startOfDay(now).getTime()) / DAY);
}

/** Whole days since the date. */
export function daysSince(iso: string, now = new Date()) {
  return -daysUntil(iso, now);
}

/** '28 Nov' */
export function dayMonShort(iso: string) {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`;
}

/** '28 November' */
export function dayMonth(iso: string) {
  const d = new Date(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** 'Monday, 14 December' */
export function weekdayDayMonth(iso: string) {
  const d = new Date(iso);
  return `${DAYS[d.getDay()]}, ${dayMonth(iso)}`;
}

/** 'Today', 'Yesterday', a weekday within the last week, else '28 Nov'. */
export function relDay(iso: string, now = new Date()) {
  const ago = daysSince(iso, now);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  if (ago > 1 && ago < 7) return DAYS[new Date(iso).getDay()];
  return dayMonShort(iso);
}

/** '7:20 am' */
export function clock(iso: string) {
  const d = new Date(iso);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h % 12 || 12}:${m} ${h < 12 ? 'am' : 'pm'}`;
}

/** 'today', '1 day ago', '6 days ago' */
export function agoText(iso: string, now = new Date()) {
  const n = daysSince(iso, now);
  if (n <= 0) return 'today';
  return n === 1 ? '1 day ago' : `${n} days ago`;
}

/** The next given weekday (0 = Sunday) after today, as ISO. */
export function nextWeekday(day: number, from = new Date()) {
  const d = startOfDay(from);
  const add = ((day - d.getDay() + 7) % 7) || 7;
  return new Date(d.getTime() + add * DAY).toISOString();
}

export function addDays(iso: string | Date, n: number) {
  return new Date(new Date(iso).getTime() + n * DAY).toISOString();
}
