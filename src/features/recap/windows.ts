import { addDays, parseDay, weekday, type Day } from '@/lib/time';

export type Period = 'Week' | 'Month';
export type Window = { period: Period; startDay: Day; endDay: Day };

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const p2 = (n: number) => String(n).padStart(2, '0');
export const monthName = (m: number) => FULL[m - 1] ?? '';
export const daysIn = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** The Monday to Sunday week that ends on the given Sunday. */
export const weekEndingOn = (sunday: Day): Window => ({ period: 'Week', startDay: addDays(sunday, -6), endDay: sunday });

/** The last Sunday on or before `day`. */
export const lastSunday = (day: Day): Day => addDays(day, -((weekday(day) + 1) % 7));

/** The month before the month `day` is in. */
export function lastMonth(day: Day): Window {
  const { y, m } = parseDay(day);
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  return { period: 'Month', startDay: `${String(py).padStart(4, '0')}-${p2(pm)}-01` as Day, endDay: `${String(py).padStart(4, '0')}-${p2(pm)}-${p2(daysIn(py, pm))}` as Day };
}

/** The first of the next month after `day`. */
export function nextFirst(day: Day): Day {
  const { y, m } = parseDay(day);
  return `${String(m === 12 ? y + 1 : y).padStart(4, '0')}-${p2(m === 12 ? 1 : m + 1)}-01` as Day;
}

/** The next Sunday strictly after `day`. */
export const nextSunday = (day: Day): Day => addDays(day, 6 - weekday(day) || 7);

/** "30 Nov to 6 Dec", "28 Dec 2026 to 3 Jan 2027", "1 to 30 November". */
export function rangeText(w: Window): string {
  const a = parseDay(w.startDay);
  const b = parseDay(w.endDay);
  if (w.startDay === w.endDay) return w.period === 'Month' ? `${a.d} ${monthName(a.m)}` : `${a.d} ${MON[a.m - 1]}`;
  if (w.period === 'Month') return `${a.d} to ${b.d} ${monthName(b.m)}`;
  if (a.y !== b.y) return `${a.d} ${MON[a.m - 1]} ${a.y} to ${b.d} ${MON[b.m - 1]} ${b.y}`;
  return `${a.d} ${MON[a.m - 1]} to ${b.d} ${MON[b.m - 1]}`;
}

export const titleOf = (w: Window): string => (w.period === 'Week' ? 'The recap' : `${monthName(parseDay(w.endDay).m)} wrap`);
export const keyOf = (w: Pick<Window, 'period' | 'endDay'>): string => `${w.period === 'Week' ? 'week' : 'month'}:${w.endDay}`;
