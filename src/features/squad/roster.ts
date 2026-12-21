import type { Day } from '@/lib/time';
import { daysSinceCall, dueIn } from './logic';
import type { CallLog, Person, Rel } from './store';
import { bdayChip, spokeFrac } from './vibe';

/**
 * The Squad list worked out once for everyone, so a squad of hundreds costs one pass per change.
 * Pure: no React. `squad.tsx` memoises it on the people and calls arrays.
 */

/** What one row needs. Kept as the same object while nothing about the person changed, so a memo row skips. */
export type Entry = {
  p: Person;
  /** Days since the last logged call. Null when none was logged. */
  since: number | null;
  /** Days until the next keep-in-touch call. Null with no gap set. */
  due: number | null;
  /** The ring: 0 just spoke, 1 time to call. Left out when there is nothing to measure. */
  frac: number | undefined;
  chip: { label: string; hot: boolean } | null;
  /** Lower case name with accents taken off, for search. */
  key: string;
  /** The A to Z heading the person sits under. */
  letter: string;
};

/** Lower case with accents removed, so "zoe" finds "Zoë". */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const letterOf = (key: string) => {
  const ch = key[0]?.toUpperCase() ?? '#';
  return ch >= 'A' && ch <= 'Z' ? ch : '#';
};

/**
 * One entry per person. `prev` is the last result: an entry whose person, call facts and day did not
 * change is handed back as the same object, so only the row that changed draws again.
 */
export function buildEntries(people: readonly Person[], calls: readonly CallLog[], today: Day, prev?: ReadonlyMap<string, Entry>): Map<string, Entry> {
  const out = new Map<string, Entry>();
  for (const p of people) {
    const since = daysSinceCall(calls, p.id, today);
    const due = dueIn(p, calls, p.id, today);
    const old = prev?.get(p.id);
    if (old && old.p === p && old.since === since && old.due === due) { out.set(p.id, old); continue; }
    const key = fold(p.name);
    out.set(p.id, {
      p, since, due,
      frac: p.everyDays || since != null ? spokeFrac(since, p.everyDays) : undefined,
      chip: p.birthday ? bdayChip(p.birthday, today) : null,
      key, letter: letterOf(key),
    });
  }
  return out;
}

const byName = (a: Entry, b: Entry) => a.p.name.localeCompare(b.p.name);

/** People with a call gap, most late first, then by name. */
export const ghostOrder = (list: readonly Entry[]) => list.filter((e) => e.due != null).sort((a, b) => a.due! - b.due! || byName(a, b));

/** Everyone, A to Z. */
export const nameOrder = (list: readonly Entry[]) => [...list].sort(byName);

/**
 * Name search. Every word typed has to start a word of the name or of what you call them ("kab me" finds
 * Kabir Mehta); a single word may also sit anywhere in the name. Names that start with it come first.
 */
export function search(list: readonly Entry[], query: string): Entry[] {
  const q = fold(query);
  if (!q) return [];
  const words = q.split(/\s+/);
  const rank = (e: Entry): number => {
    if (e.key.startsWith(q)) return 0;
    const parts = `${e.key} ${fold(e.p.callAs ?? '')}`.split(/\s+/).filter(Boolean);
    if (words.every((w) => parts.some((x) => x.startsWith(w)))) return 1;
    if (words.length === 1 && e.key.includes(q)) return 2;
    return -1;
  };
  return list
    .map((e) => ({ e, r: rank(e) }))
    .filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || byName(a.e, b.e))
    .map((x) => x.e);
}

export const relOf = (list: readonly Entry[], rel: 'All' | Rel) => (rel === 'All' ? [...list] : list.filter((e) => e.p.rel === rel));

/**
 * Keeps rows where they were while you work down the list. `order` is the fresh sort; `held` is the order
 * the rows had on screen. Ids already on screen keep their place, new ones go where the fresh sort puts them.
 */
export function holdOrder(order: readonly Entry[], held: readonly string[] | undefined): Entry[] {
  if (!held) return [...order];
  const at = new Map(held.map((id, i) => [id, i]));
  if (order.length !== held.length || order.some((e) => !at.has(e.p.id))) return [...order];
  return [...order].sort((a, b) => at.get(a.p.id)! - at.get(b.p.id)!);
}

export type Section = {
  key: string;
  /** The section title, as on the artboard: "Don’t ghost them", "Everyone". */
  title?: string;
  /** A to Z heading inside Everyone on a big squad. */
  letter?: string;
  /** Ghost rows say when the call is due and carry the "We spoke" button. Hits carry the button too. */
  kind: 'ghost' | 'all' | 'hit';
  data: Entry[];
  /** The "Show all" row under a long ghost list. */
  more?: { hidden: number; open: boolean };
};

/** Everyone, split under A to Z headings. The first heading carries the section title. */
export function lettered(list: readonly Entry[], title: string): Section[] {
  const out: Section[] = [];
  for (const e of list) {
    const last = out[out.length - 1];
    if (last && last.letter === e.letter) last.data.push(e);
    else out.push({ key: `all-${e.letter}-${out.length}`, letter: e.letter, kind: 'all', data: [e], ...(out.length ? {} : { title }) });
  }
  return out;
}
