/**
 * Small helpers shared by the Stash care features (gadgets, supplies, home, car). Days come from
 * `@/lib/time`, text from `@/lib/format`. Nothing here reads a store.
 */
import { formatDay, localePrefs, plural } from '@/lib/format';
import { diffDays, parseDay, type Day } from '@/lib/time';

/** Nine in the morning, when day-based pings ring. */
export const PING_MIN = 540;

/** A span of days in plain words: '4 days', '1 week', '6 weeks', '3 months'. */
export function span(days: number): string {
  const d = Math.max(0, Math.round(days));
  if (d < 14) return d % 7 === 0 && d > 0 ? plural(d / 7, 'week') : plural(d, 'day');
  const m = Math.round(d / 30);
  if (m >= 1 && Math.abs(d - m * 30) <= 5) return plural(m, 'month');
  if (d < 60) return plural(Math.round(d / 7), 'week');
  return plural(Math.round(d / 30.4), 'month');
}

/** Months as `Every month`, `Every 4 months`, `Every year`, `Every 2 years`. */
export function everyLine(months: number): string {
  if (months === 1) return 'Every month';
  if (months % 12 === 0) return months === 12 ? 'Every year' : `Every ${months / 12} years`;
  return `Every ${months} months`;
}

/** What the Adulting list prints under a due day. Close days are `soon`, past days `overdue`. */
export function dueLabel(day: Day, today: Day): { text: string; soon: boolean; overdue: boolean } {
  const d = diffDays(today, day);
  if (d < 0) return { text: `${plural(-d, 'day')} overdue`, soon: true, overdue: true };
  if (d === 0) return { text: 'Today', soon: true, overdue: false };
  if (d <= 30) return { text: `In ${plural(d, 'day')}`, soon: true, overdue: false };
  return { text: formatDay(day, 'monthYear'), soon: false, overdue: false };
}

/** A day with its year, in the device locale: `Mar 12, 2025` in en-US, `12 Mar 2025` in en-GB. */
export function fullDay(day: Day, month: 'short' | 'long' = 'short'): string {
  const { y, m, d } = parseDay(day);
  try {
    const at = new Date(0);
    at.setUTCFullYear(y, m - 1, d);
    return new Intl.DateTimeFormat(localePrefs().locale, { day: 'numeric', month, year: 'numeric', timeZone: 'UTC' }).format(at);
  } catch {
    return `${formatDay(day, 'short')} ${y}`;
  }
}

/** `3 weeks ago`, `in 9 days`, `today` for a day in the past or future. */
export function dayDistance(day: Day, today: Day): string {
  const d = diffDays(today, day);
  if (d === 0) return 'today';
  return d > 0 ? `in ${span(d)}` : `${span(-d)} ago`;
}

/** True when the text names something. */
export const named = (s: string): boolean => s.trim().length > 0;

/** The day plus its year when that is not this year, in the device locale: `28 Nov` or `28 Nov 2024`. */
export function shortDay(day: Day, today: Day): string {
  return parseDay(day).y === parseDay(today).y ? formatDay(day, 'short') : `${formatDay(day, 'short')} ${parseDay(day).y}`;
}

/** `Mar 2026`, month and year in the device locale. */
export function monthYear(day: Day, month: 'short' | 'long' = 'short'): string {
  const { y, m } = parseDay(day);
  try {
    const at = new Date(0);
    at.setUTCFullYear(y, m - 1, 1);
    return new Intl.DateTimeFormat(localePrefs().locale, { month, year: 'numeric', timeZone: 'UTC' }).format(at);
  } catch {
    return formatDay(day, 'monthYear');
  }
}
