/** Rules for asking about last night when the wake-up habit is ticked. Pure. */

/** A habit that means "I am up": Wake up, Woke up, Rise, Get up, Out of bed. */
export const isWakeHabit = (name: string): boolean => /\b(wake|woke|waking|rise|get up|got up|out of bed)\b/i.test(name);

/** A habit that means going to sleep: Sleep, Bed, Bedtime, Lights out. */
export const isBedHabit = (name: string): boolean => /\b(sleep|bed|bedtime|lights out)\b/i.test(name) && !isWakeHabit(name);

/**
 * A first guess for last night, in minutes: from the bedtime habit to now when there is one,
 * else the last night logged, else 7 h 30. Kept between 3 and 12 hours, on a quarter hour.
 */
export function guessSleep(i: { nowMin: number; bedMin: number | null; lastMin: number | null }): number {
  const raw = i.bedMin !== null ? (i.nowMin - i.bedMin + 1440) % 1440 : i.lastMin ?? 450;
  const fit = raw < 180 || raw > 720 ? i.lastMin ?? 450 : raw;
  return Math.round(Math.max(180, Math.min(720, fit)) / 15) * 15;
}

/** Ask only for a wake-up habit ticked today, and only when last night is not logged yet. */
export const shouldAskSleep = (i: { name: string; on: boolean; isToday: boolean; loggedMin: number | null }): boolean =>
  i.on && i.isToday && isWakeHabit(i.name) && !(i.loggedMin !== null && i.loggedMin > 0);

/** The line said back after saving. */
export function sleepThanks(min: number): string {
  if (min < 360) return 'Short night. Go easy on yourself today.';
  if (min <= 540) return 'Solid night. Saved.';
  return 'Long night. Saved.';
}
