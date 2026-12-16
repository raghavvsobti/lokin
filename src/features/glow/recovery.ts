/**
 * Recovery from logged sleep: a score, a word, and a few plain things to do about it.
 * General wellbeing pointers from sleep length only. Pure.
 */

/** The night an adult is asked to aim for, in minutes. */
export const SLEEP_NEED = 480;
/** Minutes it takes most people to fall asleep, added before the bedtime. */
const FALL_ASLEEP = 15;

export type RecoveryLevel = 'Low' | 'Fair' | 'Good' | 'Charged';
export type RecoveryTip = { kind: 'move' | 'nap' | 'coffee' | 'bed' | 'steady' | 'go'; text: string };
export type Recovery = {
  score: number; level: RecoveryLevel;
  /** Last night in minutes. */
  last: number;
  /** Minutes short of the need over the logged nights of the last 7. */
  debt: number;
  /** Nights logged in the last 7. */
  nights: number;
  /** The night to aim for tonight, in minutes. */
  tonight: number;
  /** When to be in bed tonight, as a minute of the day. Null without a wake-up time. */
  bedBy: number | null;
  line: string;
  tips: RecoveryTip[];
};

export const levelOf = (score: number): RecoveryLevel => (score < 55 ? 'Low' : score < 70 ? 'Fair' : score < 85 ? 'Good' : 'Charged');

const hm = (m: number) => (m % 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m / 60}h`);

/**
 * `nights` are the last 7 nights in minutes, oldest first, 0 for a night not logged. Returns null
 * when last night is not logged: there is nothing honest to say yet.
 */
export function recoveryOf(i: { nights: readonly number[]; feel?: 'Rough' | 'Okay' | 'Great' | null; wakeMin?: number | null; clock: (min: number) => string }): Recovery | null {
  const last = i.nights[i.nights.length - 1] ?? 0;
  if (last <= 0) return null;
  const logged = i.nights.filter((m) => m > 0);
  const avg = logged.reduce((a, b) => a + b, 0) / logged.length;
  const debt = logged.reduce((a, m) => a + Math.max(0, SLEEP_NEED - m), 0);
  // Last night weighs most. The week behind it weighs the rest. How you felt nudges it.
  const raw = 100 * (0.6 * Math.min(1, last / SLEEP_NEED) + 0.4 * Math.min(1, avg / SLEEP_NEED)) + (i.feel === 'Rough' ? -8 : i.feel === 'Great' ? 5 : 0)
    // A week of short nights adds up: one point for every half hour owed, up to 15.
    - Math.min(15, Math.round(debt / 30));
  // A very short night cannot be averaged away by a good week: under 5 hours is Low, under 6 is Fair at best.
  const cap = last < 300 ? 54 : last < 360 ? 69 : 100;
  const score = Math.max(0, Math.min(cap, Math.round(raw)));
  const level = levelOf(score);
  // Pay a little of the debt back tonight: a third of it, at most an hour, on a quarter hour.
  const extra = Math.min(60, Math.round(debt / 3 / 15) * 15);
  const tonight = SLEEP_NEED + extra;
  const bedBy = i.wakeMin == null ? null : (((i.wakeMin - tonight - FALL_ASLEEP) % 1440) + 1440) % 1440;

  const tips: RecoveryTip[] = [];
  if (level === 'Low') {
    tips.push({ kind: 'move', text: 'Keep today light. Skip the heavy lifts. A walk counts.' });
    tips.push({ kind: 'nap', text: 'A 20 minute nap before 3 pm takes the edge off.' });
  } else if (level === 'Fair') {
    tips.push({ kind: 'move', text: 'Train if you planned to, but stop one set early.' });
    tips.push({ kind: 'coffee', text: 'Last coffee by 2 pm so tonight comes easy.' });
  } else if (level === 'Good') {
    tips.push({ kind: 'go', text: 'Good day for a normal workout.' });
  } else {
    tips.push({ kind: 'go', text: 'Fully charged. Do the hard thing today.' });
  }
  const swing = logged.length >= 4 ? Math.max(...logged) - Math.min(...logged) : 0;
  if (swing > 120 && tips.length < 2) tips.push({ kind: 'steady', text: 'Your nights swing by over 2 hours. A steady bedtime helps most.' });
  tips.push(bedBy !== null
    ? { kind: 'bed', text: `In bed by ${i.clock(bedBy)} for ${hm(tonight)} before your ${i.clock(i.wakeMin!)} wake-up.` }
    : { kind: 'bed', text: `Aim for ${hm(tonight)} tonight.` });

  const line = debt >= 60 ? `${hm(last)} last night. ${hm(debt)} short over ${logged.length === 1 ? '1 night' : `${logged.length} nights`}.` : `${hm(last)} last night. No sleep debt this week.`;
  return { score, level, last, debt, nights: logged.length, tonight, bedBy, line, tips: tips.slice(0, 3) };
}
