import { Linking, Platform } from 'react-native';

import { addDays, atMin, dayKey, deviceTz, diffDays, minOf, yearlyDay, type Day, type Ms } from '@/lib/time';
import { live } from '@/lib/record';
import { plural } from '@/lib/format';
import type { Birthday, CallLog, DayMonth, Person, ShareSpan } from './store';
import { openUrl } from '@/lib/open-url';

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

/** Latest live log per person, built once per `calls` array. Store arrays are never changed in place, so a new log means a new array. */
const latest = new WeakMap<readonly CallLog[], { n: number; by: Map<string, CallLog> }>();

/** The latest live call log for each person. One pass over the logs, then kept for that array. */
export function lastCalls(calls: readonly CallLog[]): ReadonlyMap<string, CallLog> {
  const hit = latest.get(calls);
  // The length check catches an array that was pushed to after it was indexed.
  if (hit && hit.n === calls.length) return hit.by;
  const by = new Map<string, CallLog>();
  for (const c of calls) {
    if (c.deletedAt !== null) continue;
    const best = by.get(c.personId);
    if (!best || c.at > best.at) by.set(c.personId, c);
  }
  latest.set(calls, { n: calls.length, by });
  return by;
}

/** The latest live call log for one person. With hundreds of people this is a lookup, not a scan per person. */
export function lastCall(calls: readonly CallLog[], personId: string): CallLog | undefined {
  return lastCalls(calls).get(personId);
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

/** The few words under a face: when you last spoke. */
export function agoShort(since: number): string {
  if (since <= 0) return 'Today';
  if (since === 1) return 'Yesterday';
  if (since < 14) return `${since} days ago`;
  if (since < 60) return `${Math.floor(since / 7)} weeks ago`;
  return `${Math.floor(since / 30)} months ago`;
}

/** The Person hero sub line: the gap, and how late the call is. */
export function heroSub(p: Pick<Person, 'id' | 'everyDays'>, calls: readonly CallLog[], today: Day): string {
  if (!p.everyDays) return 'No call gap set';
  const n = dueIn(p, calls, p.id, today);
  const base = p.everyDays === 1 ? 'You set every day' : `You set every ${p.everyDays} days`;
  return n != null && n < 0 ? `${base} (${plural(-n, 'day')} late)` : base;
}

/** The year of the birthday that is today or next. The wish the user sends now is for that one. */
export function wishYear(b: Birthday, today: Day): number {
  return Number(addDays(today, daysUntil(b, today)).slice(0, 4));
}

/** "turns 27" for the birthday that is today or next, when the birth year is known. */
export function turnsLabel(b: Birthday, today: Day): string | null {
  if (!b.y) return null;
  const age = wishYear(b, today) - b.y;
  return age > 0 ? `turns ${age}` : null;
}

/** Birthday row sub line on Person: their city only when their zone differs from this phone's. */
export function midnightLine(p: Pick<Person, 'tz' | 'city'>, phoneTz: string = deviceTz()): string {
  if (p.tz && p.city && p.tz !== phoneTz) return `Midnight in ${p.city}`;
  return 'Midnight, your time';
}

/**
 * When the "remind me" button on Midnight sets one more wish ping, in the person's zone:
 * 8 am when it is still before 8, else 6 pm "Later today", else nothing (the day is nearly over).
 */
export function nudgeTime(p: Pick<Person, 'tz'>, at: Ms): { at: Ms; label: string } | null {
  const tz = p.tz ?? undefined;
  const day = dayKey(at, tz);
  const min = minOf(at, tz);
  if (min < 8 * 60) return { at: atMin(day, 8 * 60, tz), label: 'At 8 am' };
  if (min < 18 * 60) return { at: atMin(day, 18 * 60, tz), label: 'Later today' };
  return null;
}

/** Birthday row text on People and Person. */
export function birthdayWhen(dm: Birthday, today: Day): string {
  const n = daysUntil(dm, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'At midnight';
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

// Warm, emoji wishes, the way people send them on WhatsApp. No promises made for the user.
// `n` is what you call them ("Kuber bhaiya", "Mumma"), else the first name.
const TEMPLATES: Record<string, ((n: string) => string)[]> = {
  Family: [
    (n) => `Wish you a very happy birthday ${n}. May God bless you always ❤️🥳`,
    (n) => `Happy birthday ${n} 🎂 May you always stay healthy and happy. Love you lots ❤️`,
    (n) => `Many many happy returns of the day ${n} 🎉 May all your wishes come true 🙏❤️`,
  ],
  Relative: [
    (n) => `Wish you a very happy birthday ${n}. May God bless you with good health and happiness always 🙏🎂`,
    (n) => `Many many happy returns of the day ${n} 🎉 Have a wonderful year ahead ❤️`,
    (n) => `Happy birthday ${n} 🥳 Sending you lots of love and blessings today 🙏✨`,
  ],
  Friend: [
    (n) => `Happy birthday ${n} 🥳 Have the best year yet. Party soon 🎉`,
    (n) => `Wish you a very happy birthday ${n} ❤️ May all your dreams come true 🎂✨`,
    (n) => `Happy birthday ${n}! Another year of being iconic 😎🎉`,
  ],
  Work: [
    (n) => `Wish you a very happy birthday ${n} 🎂 Have a wonderful year ahead 🎉`,
    (n) => `Happy birthday ${n} 🥳 Wishing you a great year, at work and beyond ✨`,
  ],
};

/** The name a wish uses: what you call them, else their first name. */
export const wishName = (p: Pick<Person, 'name' | 'callAs'>) => p.callAs?.trim() || firstName(p.name);
const setOf = (rel: string) => TEMPLATES[rel] ?? TEMPLATES.Friend;

export const defaultWish = (p: Pick<Person, 'name' | 'rel' | 'callAs'>) => setOf(p.rel)[0](wishName(p));
export const wishOf = (p: Pick<Person, 'name' | 'rel' | 'wish' | 'callAs'>) => p.wish?.trim() || defaultWish(p);

/** The next template for their relationship after the current text. */
export function rewrite(p: Pick<Person, 'name' | 'rel' | 'wish' | 'callAs'>): string {
  const n = wishName(p);
  const all = setOf(p.rel).map((t) => t(n));
  const cur = all.indexOf(wishOf(p));
  return all[(cur + 1) % all.length];
}

/** Country calling codes for the regions Betterish users are most likely in. Others keep what was typed. */
export const CALLING_CODES: Readonly<Record<string, string>> = {
  IN: '91', US: '1', CA: '1', GB: '44', IE: '353', AU: '61', NZ: '64', AE: '971', SA: '966', QA: '974', SG: '65', MY: '60',
  DE: '49', FR: '33', ES: '34', IT: '39', NL: '31', BE: '32', CH: '41', AT: '43', SE: '46', NO: '47', DK: '45', PL: '48',
  PT: '351', BR: '55', MX: '52', ZA: '27', NG: '234', KE: '254', PK: '92', BD: '880', LK: '94', NP: '977', JP: '81', KR: '82',
  CN: '86', HK: '852', PH: '63', ID: '62', TH: '66', VN: '84',
};

/**
 * Keep digits and a leading plus. Returns E.164 when the number has a + or 00 prefix, or when the
 * region's calling code is known. Otherwise returns what was typed, so nothing is guessed.
 */
export function normalizePhone(raw: string, callingCode?: string): string {
  const t = raw.trim();
  const digits = t.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (t.startsWith('+')) return `+${digits}`;
  if (digits.startsWith('00')) return `+${digits.slice(2)}`;
  return callingCode ? `+${callingCode}${digits.replace(/^0+/, '')}` : t;
}

/** True when the text could be a phone number: 6 to 15 digits and only phone characters. */
export const looksLikePhone = (raw: string): boolean => /^[\d\s()+.-]+$/.test(raw.trim()) && /^\d{6,15}$/.test(raw.replace(/[^\d]/g, ''));

/** Open WhatsApp with the wish filled in. The user presses send. Falls back to wa.me where the app is missing. */
export async function openWhatsApp(text: string, phone?: string): Promise<'app' | 'web'> {
  const digits = phone?.replace(/[^\d]/g, '');
  const q = `text=${encodeURIComponent(text)}${digits ? `&phone=${digits}` : ''}`;
  const app = `whatsapp://send?${q}`;
  const web = `https://wa.me/${digits ?? ''}?text=${encodeURIComponent(text)}`;
  try {
    if (Platform.OS !== 'web' && (await Linking.canOpenURL(app))) {
      await Linking.openURL(app);
      return 'app';
    }
  } catch {
    // fall through to the web link
  }
  await Linking.openURL(web);
  return 'web';
}

export async function call(phone: string): Promise<void> {
  await openUrl(`tel:${phone.replace(/[^\d+]/g, '')}`);
}

export const SPAN_LABEL: Record<ShareSpan, string> = { '15 min': '15 min', '1 hour': '1 hour', '8 hours': '8 hours' };

/** The Map status line. `names` are the people I share with, never the people who share with me. */
export function statusLine(names: readonly string[], span: ShareSpan): string {
  if (names.length === 0) return 'Ghost mode. Nobody sees you.';
  const who = names.length === 1 ? names[0]
    : names.length <= 3 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
      : `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`;
  return `${who} ${names.length === 1 ? 'sees' : 'see'} you for ${SPAN_LABEL[span]}.`;
}
