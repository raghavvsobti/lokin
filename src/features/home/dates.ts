/**
 * Date and money helpers shared by the Stash care screens (gadgets, refills, adulting, car).
 * Dates are stored as local ISO days, 'YYYY-MM-DD'.
 */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = 86_400_000;

export type ISODay = string;

export function parseDay(d: ISODay): Date {
  const [y, m, dd] = d.split('-').map(Number);
  return new Date(y, (m || 1) - 1, dd || 1);
}

export function toDay(d: Date): ISODay {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function today(): ISODay {
  return toDay(new Date());
}

export function addDays(d: ISODay, n: number): ISODay {
  const x = parseDay(d);
  x.setDate(x.getDate() + Math.round(n));
  return toDay(x);
}

export function addMonths(d: ISODay, n: number): ISODay {
  const x = parseDay(d);
  const day = x.getDate();
  x.setDate(1);
  x.setMonth(x.getMonth() + n);
  const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
  x.setDate(Math.min(day, last));
  return toDay(x);
}

export const addYears = (d: ISODay, n: number) => addMonths(d, n * 12);

/** Whole days from a to b (b - a). */
export function daysBetween(a: ISODay, b: ISODay): number {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / DAY);
}

export const daysFromNow = (d: ISODay) => daysBetween(today(), d);
export const daysAgo = (d: ISODay) => daysBetween(d, today());

/** The artboards were drawn on 9 Dec 2025. Seed dates move with the first run so the relative story stays the same. */
const DESIGN_DAY = '2025-12-09';
let shift: number | null = null;
export function seedDay(d: ISODay): ISODay {
  if (shift == null) shift = daysBetween(DESIGN_DAY, today());
  return addDays(d, shift);
}

const mon = (m: number) => MONTHS[m].slice(0, 3);

/** '12 March 2025' */
export const fmtFull = (d: ISODay) => {
  const x = parseDay(d);
  return `${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}`;
};
/** '2 October' (adds the year when not this year) */
export const fmtDayMonth = (d: ISODay) => {
  const x = parseDay(d);
  const y = x.getFullYear() === new Date().getFullYear() ? '' : ` ${x.getFullYear()}`;
  return `${x.getDate()} ${MONTHS[x.getMonth()]}${y}`;
};
/** '28 Nov' (adds the year when not this year) */
export const fmtShort = (d: ISODay) => {
  const x = parseDay(d);
  const y = x.getFullYear() === new Date().getFullYear() ? '' : ` ${x.getFullYear()}`;
  return `${x.getDate()} ${mon(x.getMonth())}${y}`;
};
/** 'Mar 2026' */
export const fmtMonYear = (d: ISODay) => {
  const x = parseDay(d);
  return `${mon(x.getMonth())} ${x.getFullYear()}`;
};
/** 'March 2026' */
export const fmtMonthYear = (d: ISODay) => {
  const x = parseDay(d);
  return `${MONTHS[x.getMonth()]} ${x.getFullYear()}`;
};
/** 'March', or 'March 2027' when more than 11 months away. */
export const fmtMonth = (d: ISODay) => {
  const x = parseDay(d);
  return Math.abs(daysFromNow(d)) > 330 ? `${MONTHS[x.getMonth()]} ${x.getFullYear()}` : MONTHS[x.getMonth()];
};
/** 'Today, 9 December' or '9 December' */
export const fmtWhen = (d: ISODay) => (d === today() ? `Today, ${fmtDayMonth(d)}` : fmtDayMonth(d));

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** A span of days in plain words: '4 days', '1 week', '6 weeks', '3 months'. */
export function span(days: number): string {
  const d = Math.max(0, Math.round(days));
  if (d < 14) return d % 7 === 0 && d > 0 ? plural(d / 7, 'week') : plural(d, 'day');
  const m = Math.round(d / 30);
  if (m >= 1 && Math.abs(d - m * 30) <= 5) return plural(m, 'month');
  if (d < 60) return plural(Math.round(d / 7), 'week');
  return plural(Math.round(d / 30.4), 'month');
}

/** '₹84,990' with Indian digit groups. */
export function rupees(n: number): string {
  return `₹${group(Math.round(n))}`;
}

export function group(n: number): string {
  const s = String(Math.abs(Math.round(n)));
  const last = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return (n < 0 ? '-' : '') + (rest ? `${rest},${last}` : last);
}

/** Digits out of a typed amount: '₹2,450' -> 2450. */
export const num = (s: string) => Number(s.replace(/[^\d.]/g, '')) || 0;

export { MONTHS };
