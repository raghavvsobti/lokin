import { HERO } from '@/theme';
import { plural } from '@/lib/format';
import { live } from '@/lib/record';
import type { Day } from '@/lib/time';
import { daysSinceCall, daysUntil, dueIn, firstName } from './logic';
import { RELS, type Birthday, type CallLog, type Person, type Rel } from './store';

/** Pure helpers behind the friend-group look of Squad. No React, so they are easy to test. */

/** Read at call time, so a new theme recolours the faces. */
const STICKERS = () => [HERO.pop, HERO.rose, HERO.sky, HERO.butter, HERO.sand, HERO.mint] as const;

/** A sticker color picked from the name, the same on every launch and on every screen. */
export function tintOf(name: string): string {
  const s = name.trim().toLowerCase();
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  const all = STICKERS();
  return all[h % all.length]!;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex2 = (n: number) => Math.round(n).toString(16).padStart(2, '0');

/** Straight mix of two #rrggbb colors. `t` 0 gives `a`, 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${[0, 1, 2].map((i) => hex2(x[i]! + (y[i]! - x[i]!) * t)).join('')}`;
}

export const GREEN = '#3fbf7f';

/** Share of the gap that has gone by since you spoke, 0 to 1. Never spoke is full. No gap set compares against a month. */
export function spokeFrac(since: number | null, every: number | null): number {
  if (since == null) return 1;
  return Math.max(0, Math.min(1, since / (every || 30)));
}

/** Green when fresh, butter in the middle, tomato when it is time. */
export function ringColor(t: number): string {
  const k = Math.max(0, Math.min(1, t));
  return k < 0.5 ? mix(GREEN, HERO.butter, k * 2) : mix(HERO.butter, HERO.pop, (k - 0.5) * 2);
}

/** How close a relationship runs, 0 to 1. Drives the warm gradient on a row. */
export function warmth(rel: Rel): number {
  return rel === 'Family' ? 1 : rel === 'Friend' ? 0.7 : rel === 'Relative' ? 0.45 : 0.2;
}

/** The birthday countdown chip. Null when it is more than a month away. */
export function bdayChip(b: Birthday, today: Day): { label: string; hot: boolean } | null {
  const n = daysUntil(b, today);
  if (n > 30) return null;
  if (n === 0) return { label: 'Birthday today', hot: true };
  if (n === 1) return { label: 'Birthday tomorrow', hot: true };
  return { label: `Birthday in ${plural(n, 'day')}`, hot: n <= 7 };
}

export type PingPick = { person: Person; daysLate: number; since: number | null };

/** The friend you owe a message: most overdue first, then someone with a number, then name. */
export function pingPick(people: readonly Person[], calls: readonly CallLog[], today: Day): PingPick | null {
  const due = live(people as Person[])
    .map((person) => ({ person, n: dueIn(person, calls, person.id, today) }))
    .filter((x): x is { person: Person; n: number } => x.n != null && x.n <= 0)
    .sort((a, b) => a.n - b.n || Number(!!b.person.phone) - Number(!!a.person.phone) || a.person.name.localeCompare(b.person.name));
  const top = due[0];
  return top ? { person: top.person, daysLate: Math.max(0, -top.n), since: daysSinceCall(calls, top.person.id, today) } : null;
}

/** One line under the "Who to ping" name. Same person, same line, so it does not flicker. */
export function pingLine(name: string, since: number | null): string {
  const n = firstName(name);
  if (since == null) return `You have not logged a single chat with ${n}. Start one.`;
  if (since <= 1) return `${n} is fresh. Send a meme anyway.`;
  if (since < 14) return `${since} days of silence with ${n}. Still fixable.`;
  if (since < 60) return `${n} has been waiting ${since} days. One text fixes it.`;
  return `${since} days. ${n} might think you moved cities.`;
}

export type RelTab = { key: 'All' | Rel; label: string; n: number };
const REL_LABEL: Record<Rel, string> = { Friend: 'Friends', Family: 'Family', Relative: 'Relatives', Work: 'Work' };

/** Filter tabs for the Squad lists: All, then each kind of person you have, with counts. None when everyone is one kind. */
export function relTabs(people: readonly { rel: Rel }[]): RelTab[] {
  const used = RELS.filter((r) => people.some((p) => p.rel === r));
  if (used.length < 2) return [];
  return [{ key: 'All', label: 'All', n: people.length }, ...used.map((r) => ({ key: r, label: REL_LABEL[r], n: people.filter((p) => p.rel === r).length }))];
}

export type StripFace = { person: Person; badge: 'late' | 'bday' | null; frac: number | undefined };

/**
 * The row of faces at the top of Squad. People you owe a call come first (most late first),
 * then birthdays inside a week, then everyone else by name. The badge says why someone is up front.
 */
export function stripFaces(people: readonly Person[], calls: readonly CallLog[], today: Day): StripFace[] {
  const rank = (p: Person) => {
    const due = dueIn(p, calls, p.id, today);
    const bday = p.birthday ? daysUntil(p.birthday, today) : 999;
    if (due != null && due <= 0) return { group: 0, key: due, badge: 'late' as const };
    if (bday <= 7) return { group: 1, key: bday, badge: 'bday' as const };
    return { group: 2, key: 0, badge: null };
  };
  return live(people as Person[])
    .map((person) => {
      const since = daysSinceCall(calls, person.id, today);
      return { person, r: rank(person), frac: person.everyDays || since != null ? spokeFrac(since, person.everyDays) : undefined };
    })
    .sort((a, b) => a.r.group - b.r.group || a.r.key - b.r.key || a.person.name.localeCompare(b.person.name))
    .map(({ person, r, frac }) => ({ person, badge: r.badge, frac }));
}

/** One line under the Squad title: how many people, and how many you owe a call. */
export function squadLine(people: readonly Person[], calls: readonly CallLog[], today: Day): string {
  const all = live(people as Person[]);
  if (!all.length) return '';
  const late = all.filter((p) => { const n = dueIn(p, calls, p.id, today); return n != null && n <= 0; }).length;
  const who = plural(all.length, 'person', 'people');
  return late ? `${who}. ${late} to call.` : `${who}. All caught up.`;
}
