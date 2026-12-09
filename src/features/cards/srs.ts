import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/**
 * Spaced repetition shared by flash cards and Word drop (docs/SCOPE.md, Memory check):
 * Forgot returns tomorrow, Kinda in 3 days, Easy in 7, then 14 and 30.
 */
export type Grade = 'forgot' | 'kinda' | 'easy';

export const DAY = 24 * 60 * 60 * 1000;

/** Interval in days after a grade, given the current interval (0 = never reviewed). */
export function nextInterval(current: number, grade: Grade): number {
  if (grade === 'forgot') return 1;
  if (grade === 'kinda') return 3;
  if (current >= 14) return 30;
  if (current >= 7) return 14;
  return 7;
}

/** Start of the local day, so a card due "tomorrow" is due from midnight. */
export function startOfDay(t = Date.now()) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Due time for a new interval, counted from today. */
export const dueIn = (days: number) => startOfDay() + days * DAY;

export const isDue = (due: number) => due <= Date.now();

/** "tomorrow", "3 days", "7 days". */
export function inLabel(days: number) {
  return days === 1 ? 'tomorrow' : `${days} days`;
}

/** Local day key, e.g. 2026-12-09. */
export function dayKey(t: number | Date = Date.now()) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Light tap on checks and grades. No-op on web. */
export function buzz(kind: 'tap' | 'done' | 'warn' = 'tap') {
  if (Platform.OS === 'web') return;
  if (kind === 'tap') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  else Haptics.notificationAsync(kind === 'done' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {});
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "Tuesday, 8 December". */
export function longDate(t: number | Date = Date.now()) {
  const d = new Date(t);
  return `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
