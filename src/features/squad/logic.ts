import { Linking, Platform } from 'react-native';

import { atMin, dayKey, diffDays, yearlyDay, type Day, type Ms } from '@/lib/time';
import { live } from '@/lib/record';
import { plural } from '@/lib/format';
import type { Birthday, CallLog, DayMonth, Person, ShareSpan } from './store';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
export const initial = (name: string) => (name.trim()[0] ?? '?').toUpperCase();

/** '3 March'. */
export const fmtDM = (dm: DayMonth) => `${dm.d} ${MONTHS[dm.m]}`;

/** The day this birthday or anniversary falls on in `year`. 29 February follows the person's choice. */
export function dayIn(dm: DayMonth & { feb29?: 'feb28' | 'mar1' }, year: number): Day {
  return yearlyDay(year, dm.m + 1, dm.d, dm.feb29 ?? 'feb28');
}

/** Whole days from `today` to the next time this day comes round. 0 means today. */
export function daysUntil(dm: DayMonth & { feb29?: 'feb28' | 'mar1' }, today: Day): number {
  const year = Number(today.slice(0, 4));
  const n = diffDays(today, dayIn(dm, year));
  return n >= 0 ? n : diffDays(today, dayIn(dm, year + 1));
}

/** The latest live call log for one person. */
export function lastCall(calls: readonly CallLog[], personId: string): CallLog | undefined {
  let best: CallLog | undefined;
  for (const c of calls) if (c.personId === personId && c.deletedAt === null && (!best || c.at > best.at)) best = c;
  return best;
}

/** Whole calendar days since the last call. Null when none was logged. */
export function daysSinceCall(calls: readonly CallLog[], personId: string, today: Day, tz?: string): number | null {
  const l = lastCall(calls, personId);
  return l ? diffDays(dayKey(l.at, tz), today) : null;
}

/** Days until the next keep-in-touch call. 0 or less means due. Null with no gap set. A person never called is due now. */
export function dueIn(p: Pick<Person, 'everyDays'>, calls: readonly CallLog[], personId: string, today: Day, tz?: string): number | null {
  if (!p.everyDays) return null;
  const since = daysSinceCall(calls, personId, today, tz);
  return since == null ? 0 : p.everyDays - since;
}

/** Label for a call that is `n` days from due. */
export function dueLabel(n: number): string {
  if (n < 0) return `${plural(-n, 'day')} late`;
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  return `In ${n} days`;
}

export function lastSpokeLabel(since: number | null): string {
  if (since == null) return 'No call logged yet';
  if (since <= 0) return 'Last spoke today';
  if (since === 1) return 'Last spoke yesterday';
  return `Last spoke ${since} days ago`;
}

/** Birthday row text on People and Person. */
export function birthdayWhen(dm: Birthday, today: Day): string {
  const n = daysUntil(dm, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tonight at 12:00 am';
  if (n < 7) return `In ${n} days`;
  return fmtDM(dm);
}

/**
 * People whose birthday is the nearest one inside 7 days (today counts), sorted by name.
 * Ties share a day, so two friends born on the same date both show.
 */
export function heroPeople(people: readonly Person[], today: Day): { people: Person[]; inDays: number } | null {
  let best = Infinity;
  const withDays = live(people as Person[])
    .filter((p): p is Person & { birthday: Birthday } => !!p.birthday)
    .map((p) => ({ p, n: daysUntil(p.birthday, today) }));
  for (const w of withDays) best = Math.min(best, w.n);
  if (best > 7) return null;
  const list = withDays.filter((w) => w.n === best).map((w) => w.p).sort((a, b) => a.name.localeCompare(b.name));
  return { people: list, inDays: best };
}

/** The instant the wish is due: 00:00 on the birthday in their zone (or the active zone). */
export function wishInstant(p: Pick<Person, 'birthday' | 'tz'>, year: number): Ms | null {
  if (!p.birthday) return null;
  return atMin(dayIn(p.birthday, year), 0, p.tz);
}

const TEMPLATES: Record<string, (n: string) => string> = {
  Friend: (n) => `Happy birthday, ${n}. Have a great year. Dinner is on me this weekend.`,
  Family: (n) => `Happy birthday, ${n}. Grateful for you every single day. Big hug from me.`,
  Relative: (n) => `Happy birthday, ${n}. Wishing you a lovely year. Thinking of you today.`,
  Work: (n) => `Happy birthday, ${n}. Hope you have a great day.`,
};
const ALT = [
  (n: string) => `Happy birthday, ${n}! Another year of you being iconic. Cake soon.`,
  (n: string) => `${n}, happy birthday. Let us celebrate this weekend.`,
];

export const defaultWish = (p: Pick<Person, 'name' | 'rel'>) => (TEMPLATES[p.rel] ?? TEMPLATES.Friend)(firstName(p.name));
export const wishOf = (p: Pick<Person, 'name' | 'rel' | 'wish'>) => p.wish?.trim() || defaultWish(p);

/** The next template after the current text. */
export function rewrite(p: Pick<Person, 'name' | 'rel' | 'wish'>): string {
  const n = firstName(p.name);
  const all = [defaultWish(p), ...ALT.map((t) => t(n))];
  const cur = all.indexOf(wishOf(p));
  return all[(cur + 1) % all.length];
}

/** Keep digits and a leading plus. Returns an E.164 string, or what was typed when the country is unknown. */
export function normalizePhone(raw: string, callingCode = '91'): string {
  const t = raw.trim();
  const digits = t.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (t.startsWith('+')) return `+${digits}`;
  if (digits.startsWith('00')) return `+${digits.slice(2)}`;
  return `+${callingCode}${digits.replace(/^0+/, '')}`;
}

/** Open WhatsApp with the wish filled in. The user presses send. Falls back to wa.me where the app is missing. */
export async function openWhatsApp(text: string, phone?: string): Promise<void> {
  const digits = phone?.replace(/[^\d]/g, '');
  const q = `text=${encodeURIComponent(text)}${digits ? `&phone=${digits}` : ''}`;
  const app = `whatsapp://send?${q}`;
  const web = `https://wa.me/${digits ?? ''}?text=${encodeURIComponent(text)}`;
  try {
    if (Platform.OS !== 'web' && (await Linking.canOpenURL(app))) return void (await Linking.openURL(app));
  } catch {
    // fall through to the web link
  }
  await Linking.openURL(web);
}

export async function call(phone: string): Promise<void> {
  await Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`);
}

export const SPAN_LABEL: Record<ShareSpan, string> = { '15 min': '15 min', '1 hour': '1 hour', '8 hours': '8 hours' };
