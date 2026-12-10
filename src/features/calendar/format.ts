import { localePrefs, formatTime } from '@/lib/format';
import { addDays, parseDay, startOfWeek, weekday, type Day, type Min, type Weekday } from '@/lib/time';

const at = (d: Day): Date => {
  const { y, m, d: dd } = parseDay(d);
  const date = new Date(0);
  date.setUTCFullYear(y, m - 1, dd);
  return date;
};

const fmt = (d: Day, o: Intl.DateTimeFormatOptions): string => {
  try {
    return new Intl.DateTimeFormat(localePrefs().locale, { ...o, timeZone: 'UTC' }).format(at(d));
  } catch {
    return d;
  }
};

/** '7:30 pm' or '19:30', by the phone's clock. */
export const fmtTime = (min: Min): string => formatTime(min);

/** First day of the week as the phone says: 0 is Monday. */
export const firstWeekday = (): Weekday => localePrefs().weekStart;

/** 'Friday' */
export const weekdayName = (d: Day): string => fmt(d, { weekday: 'long' });
/** 'December' */
export const monthName = (d: Day): string => fmt(d, { month: 'long' });
/** 'Mon, 14 December' */
export const headingDay = (d: Day): string => fmt(d, { weekday: 'short', day: 'numeric', month: 'long' });
/** 'Friday 11 December' for a screen reader. */
export const spokenDay = (d: Day): string => `${weekdayName(d)} ${parseDay(d).d} ${monthName(d)}`;
/** 'Sun, 20 Dec' */
export const shortDay = (d: Day): string => fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });
/** 'Sunday, 20 December' */
export const longDay = (d: Day): string => fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });

/** The seven weekday header letters, starting at the phone's first weekday. */
export function weekdayLetters(): string[] {
  const start = startOfWeek('2026-12-07', firstWeekday());
  return Array.from({ length: 7 }, (_, i) => fmt(addDays(start, i), { weekday: 'narrow' }));
}

/** The title of a month: the year shows when it is not this year, and always in January and December. */
export function monthTitle(first: Day, today: Day): string {
  const { y, m } = parseDay(first);
  const sameYear = y === parseDay(today).y;
  return sameYear && m !== 1 && m !== 12 ? monthName(first) : fmt(first, { month: 'long', year: 'numeric' });
}

export { weekday };
