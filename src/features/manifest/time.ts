import { parseTime } from '@/lib/notify';

/** Local calendar day as 'YYYY-MM-DD'. */
export function dayKey(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

/** The day `n` days from `d` (negative for the past). */
export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Whole days between two day keys (b - a). */
export function daysBetween(a: string, b: string): number {
  const pa = new Date(`${a}T12:00:00`);
  const pb = new Date(`${b}T12:00:00`);
  return Math.round((pb.getTime() - pa.getTime()) / 86400000);
}

/** Minutes since midnight for '6:30 am'. */
export function minutesOf(t: string): number {
  const { hour, minute } = parseTime(t);
  return hour * 60 + minute;
}

/** '6:30 am' from minutes since midnight. */
export function fromMinutes(total: number): string {
  const m = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const min = m % 60;
  const ap = h < 12 ? 'am' : 'pm';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(min).padStart(2, '0')} ${ap}`;
}

/** '10:00 pm' -> '10 pm', '6:30 am' stays. */
export function shortTime(t: string): string {
  return t.replace(/:00(?=\s)/, '');
}

/** Morning, Afternoon, Evening or Night for a reminder time. */
export function partOfDay(t: string): 'Morning' | 'Afternoon' | 'Evening' | 'Night' {
  const h = Math.floor(minutesOf(t) / 60);
  if (h >= 4 && h < 12) return 'Morning';
  if (h >= 12 && h < 17) return 'Afternoon';
  if (h >= 17 && h < 21) return 'Evening';
  return 'Night';
}

export function sortTimes(ts: readonly string[]): string[] {
  return [...ts].sort((a, b) => minutesOf(a) - minutesOf(b));
}

/** 72 -> '1:12'. */
export function clock(secs: number): string {
  const s = Math.max(0, Math.round(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
