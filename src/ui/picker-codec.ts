import { atMin, dayKey, isDay, minOf, type Min, type Ms } from '@/lib/time';
import { roundMin } from './picker-row';

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** A minute of the day as the value of `<input type="time">`. */
export function timeToInput(min: Min | null): string {
  return min === null ? '' : `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

/** The minute of the day in an `<input type="time">` value, rounded to `step`. Null when empty or invalid. */
export function timeFromInput(text: string, step: number): Min | null {
  const m = /^(\d{2}):(\d{2})/.exec(text);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return roundMin(Number(m[1]) * 60 + Number(m[2]), step);
}

/** A month as the value of `<input type="month">`. */
export function monthToInput(v: { y: number; m: number } | null): string {
  return v ? `${pad(v.y, 4)}-${pad(v.m)}` : '';
}

/** The month in an `<input type="month">` value. Null when empty or invalid. */
export function monthFromInput(text: string): { y: number; m: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(text);
  return m && Number(m[2]) >= 1 && Number(m[2]) <= 12 ? { y: Number(m[1]), m: Number(m[2]) } : null;
}

/** An instant as the value of `<input type="datetime-local">`, in the active zone. */
export function dateTimeToInput(at: Ms | null): string {
  return at === null ? '' : `${dayKey(at)}T${timeToInput(minOf(at))}`;
}

/** The instant in an `<input type="datetime-local">` value, read in the active zone. Null when incomplete. */
export function dateTimeFromInput(text: string): Ms | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(text);
  const min = m ? timeFromInput(m[2], 1) : null;
  return m && isDay(m[1]) && min !== null ? atMin(m[1], min) : null;
}
