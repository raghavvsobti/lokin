import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { usePings } from '@/lib/notify';
import { useSquad, type DayMonth, type Person } from './store';

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const DAY = 864e5;
const startOfDay = (t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate());

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
export const initial = (name: string) => (name.trim()[0] ?? '?').toUpperCase();

/** '3 March'. */
export const fmtDM = (dm: DayMonth) => `${dm.d} ${MONTHS[dm.m]}`;

/** Whole days since an ISO time, by calendar day. */
export function daysSince(iso: string | undefined, now = new Date()) {
  if (!iso) return null;
  return Math.round((startOfDay(now).getTime() - startOfDay(new Date(iso)).getTime()) / DAY);
}

/** Days until the next keep-in-touch call. 0 or less means due today. */
export function dueIn(p: Person, now = new Date()) {
  if (!p.every) return null;
  const since = daysSince(p.lastSpoke, now);
  return since == null ? 0 : p.every - since;
}

export function dueLabel(n: number) {
  if (n <= 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  return `In ${n} days`;
}

export function lastSpokeLabel(p: Person) {
  const n = daysSince(p.lastSpoke);
  if (n == null) return 'No call logged yet';
  if (n <= 0) return 'Last spoke today';
  if (n === 1) return 'Last spoke yesterday';
  return `Last spoke ${n} days ago`;
}

/** 29 February falls on 28 February in years without it. */
function onYear(dm: DayMonth, year: number) {
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const d = dm.m === 1 && dm.d === 29 && !leap ? 28 : dm.d;
  return new Date(year, dm.m, d);
}

/** Days until the next time this day comes round. 0 = today. */
export function daysUntil(dm: DayMonth, now = new Date()) {
  const today = startOfDay(now);
  let next = onYear(dm, today.getFullYear());
  if (next < today) next = onYear(dm, today.getFullYear() + 1);
  return Math.round((next.getTime() - today.getTime()) / DAY);
}

export function birthdayWhen(dm: DayMonth) {
  const n = daysUntil(dm);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tonight at 12:00 am';
  if (n < 7) return `In ${n} days`;
  return fmtDM(dm);
}

/** The person with the nearest birthday (today counts). */
export function nextBirthday(people: Person[]) {
  return people
    .filter((p): p is Person & { birthday: DayMonth } => !!p.birthday)
    .sort((a, b) => daysUntil(a.birthday) - daysUntil(b.birthday))[0];
}

const TEMPLATES = [
  (n: string) => `Happy birthday, ${n}. Have a great year. Dinner is on me this weekend.`,
  (n: string) => `Happy birthday, ${n}! Another year of you being iconic. Cake soon, I promise.`,
  (n: string) => `${n}, happy birthday. Grateful for you every single day. Big hug from me.`,
  (n: string) => `HBD ${n}! Main character energy all year. Let us celebrate this weekend.`,
];

export const defaultWish = (p: Person) => TEMPLATES[0](firstName(p.name));

/** The next template after the current text. */
export function rewrite(p: Person) {
  const n = firstName(p.name);
  const cur = TEMPLATES.findIndex((t) => t(n) === (p.wish ?? defaultWish(p)));
  return TEMPLATES[(cur + 1) % TEMPLATES.length](n);
}

export const wishOf = (p: Person) => p.wish ?? defaultWish(p);

/**
 * Open WhatsApp with the wish filled in. WhatsApp does not let an app send for
 * you, so the user presses send. Falls back to wa.me where the app is missing (web).
 */
export async function openWhatsApp(text: string, phone?: string) {
  const digits = phone?.replace(/[^\d]/g, '');
  const q = `text=${encodeURIComponent(text)}${digits ? `&phone=${digits}` : ''}`;
  const app = `whatsapp://send?${q}`;
  const web = digits ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
  try {
    if (Platform.OS !== 'web' && (await Linking.canOpenURL(app))) return void (await Linking.openURL(app));
  } catch {
    // fall through to the web link
  }
  await Linking.openURL(web);
}

export async function call(phone: string) {
  await Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`);
}

/**
 * Schedule this person's birthday pings: 12:00 am with the wish, and an 8:00 am
 * nudge. Yearly, on the phone. Replaces any earlier ones.
 * Note: it fires at midnight on this phone, not yet in their city's time zone.
 */
export async function scheduleWish(p: Person) {
  if (Platform.OS === 'web') return;
  for (const id of p.notifIds ?? []) await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  if (!p.birthday || !usePings.getState().on.wish) {
    useSquad.getState().update(p.id, { notifIds: [] });
    return;
  }
  const day = p.birthday.m === 1 && p.birthday.d === 29 ? 28 : p.birthday.d;
  const n = firstName(p.name);
  const ids: string[] = [];
  const at = async (hour: number, title: string, body: string) => {
    const content = { title, body, data: { to: 'Midnight', kind: 'wish', id: p.id } };
    const base = { type: Notifications.SchedulableTriggerInputTypes.YEARLY, day, month: p.birthday!.m, hour, minute: 0 } as const;
    try {
      ids.push(await Notifications.scheduleNotificationAsync({ content, trigger: { ...base, delivery: 'alarmClock' } }));
    } catch {
      ids.push(await Notifications.scheduleNotificationAsync({ content, trigger: base }));
    }
  };
  try {
    await at(0, `It’s ${n}’s birthday`, wishOf(p));
    await at(8, `Wish ${n} yet?`, 'Your wish is drafted. Tap to send it on WhatsApp.');
  } catch {
    // Notifications not allowed: the wish still shows on Squad.
  }
  useSquad.getState().update(p.id, { notifIds: ids });
}

/** A one-off reminder at 8:00 am today (or tomorrow if it is past 8). */
export async function remindAt8(p: Person) {
  if (Platform.OS === 'web') return;
  const d = new Date();
  d.setHours(8, 0, 0, 0);
  if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
  await Notifications.scheduleNotificationAsync({
    content: { title: `Wish ${firstName(p.name)} yet?`, body: wishOf(p), data: { to: 'Midnight', kind: 'wish', id: p.id } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: d },
  }).catch(() => {});
}
