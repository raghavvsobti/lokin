/** Global search ranking. Pure: no stores, no screens, no clock (the caller passes `at`). */
import type { IconName } from '@/ui/icon';
import type { Ms } from '@/lib/time';

export type Kind =
  | 'person' | 'habit' | 'task' | 'note' | 'event' | 'medicine' | 'gadget' | 'supply' | 'cloth'
  | 'list' | 'goal' | 'card' | 'word' | 'journal' | 'vault' | 'place' | 'screen';

/** Group order when two groups tie, and the label of each group. */
export const KINDS: readonly { kind: Kind; label: string }[] = [
  { kind: 'screen', label: 'Screens' },
  { kind: 'person', label: 'People' },
  { kind: 'habit', label: 'Habits' },
  { kind: 'task', label: 'Tasks and reminders' },
  { kind: 'note', label: 'Notes' },
  { kind: 'event', label: 'Calendar events' },
  { kind: 'medicine', label: 'Medicines' },
  { kind: 'gadget', label: 'Gadgets' },
  { kind: 'supply', label: 'Supplies' },
  { kind: 'cloth', label: 'Wardrobe' },
  { kind: 'list', label: 'Lists and list items' },
  { kind: 'goal', label: 'Goals' },
  { kind: 'card', label: 'Flash cards' },
  { kind: 'word', label: 'Words' },
  { kind: 'journal', label: 'Journal pages' },
  { kind: 'vault', label: 'Vault documents' },
  { kind: 'place', label: 'Saved places' },
];

/** One thing that can be found. Plain data, so a recent can store it. */
export type Item = {
  /** Unique across kinds: `person:abc`. */
  key: string;
  kind: Kind;
  title: string;
  /** Searched, never shown (a note's text, a task's steps). */
  body?: string;
  /** The one line under the title. */
  sub: string;
  icon: IconName;
  /** Artboard name to open. */
  to: string;
  params?: Record<string, string>;
  /** Lists opens on this tab. */
  seg?: 'Shopping' | 'Wishlist';
  /** Last touched, for recency. 0 when it has no date. */
  at: Ms;
};

export const GROUP_MAX = 5;

const MARKS = /[̀-ͯ]/g;

/** Lower case, no accents. `map[i]` is the index in `s` of folded char `i`, so a match can be marked in the original. */
export function foldMap(s: string): { text: string; map: number[] } {
  let text = '';
  const map: number[] = [];
  let i = 0;
  for (const ch of s) {
    const f = ch.normalize('NFD').replace(MARKS, '').toLowerCase();
    for (let k = 0; k < f.length; k++) map.push(i);
    text += f;
    i += ch.length;
  }
  return { text, map };
}

/** Case and accent insensitive form of a string. */
export const fold = (s: string): string => foldMap(s).text;

/** The words of a query: folded, split on spaces, empty ones dropped. */
export function tokens(q: string): string[] {
  return fold(q).split(/\s+/).filter(Boolean);
}

const isWordChar = (ch: string): boolean => /[\p{L}\p{N}]/u.test(ch);

export const SCORE = { exact: 160, prefix: 100, word: 100, mid: 40, bodyWeight: 0.35, recencyMax: 10 } as const;

/** How well one folded token sits in one folded text: start of a word beats the middle of one; 0 = no match. */
export function tokenScore(text: string, tok: string): number {
  if (!tok) return 0;
  let best = 0;
  let from = 0;
  for (;;) {
    const at = text.indexOf(tok, from);
    if (at < 0) break;
    const starts = at === 0 || !isWordChar(text[at - 1]!);
    if (starts) {
      // The first word of the text counts a little more than a later one.
      best = Math.max(best, at === 0 ? SCORE.prefix + 10 : SCORE.prefix);
      if (best === SCORE.prefix + 10) break;
    } else best = Math.max(best, SCORE.mid);
    from = at + 1;
  }
  return best;
}

/** Recent beats old, but never enough to beat a better kind of match (max 10 points). */
export function recency(at: Ms, nowMs: Ms): number {
  if (!at) return 0;
  const days = Math.max(0, (nowMs - at) / 864e5);
  return SCORE.recencyMax * Math.pow(0.5, days / 30);
}

/** Score of an item for a query, or 0 when it does not match. Every word of the query has to match title or body. */
export function scoreItem(item: Item, q: string, nowMs: Ms): number {
  const toks = tokens(q);
  if (!toks.length) return 0;
  const title = fold(item.title);
  const body = item.body ? fold(item.body) : '';
  let total = 0;
  for (const t of toks) {
    const inTitle = tokenScore(title, t);
    const inBody = body ? tokenScore(body, t) * SCORE.bodyWeight : 0;
    const s = Math.max(inTitle, inBody);
    if (s === 0) return 0;
    total += s;
  }
  if (title === toks.join(' ')) total += SCORE.exact;
  return total + recency(item.at, nowMs);
}

export type Hit = { item: Item; score: number };
export type Group = { kind: Kind; label: string; total: number; hits: Hit[]; best: number };

/**
 * Group the matches by kind. Best match first inside a group (ties: newer, then A to Z); groups ordered by
 * their best match (ties: the order of KINDS). `hits` holds all matches; `visible` cuts it.
 */
export function rank(items: readonly Item[], q: string, nowMs: Ms): Group[] {
  const by = new Map<Kind, Hit[]>();
  for (const item of items) {
    const score = scoreItem(item, q, nowMs);
    if (score <= 0) continue;
    const list = by.get(item.kind);
    if (list) list.push({ item, score });
    else by.set(item.kind, [{ item, score }]);
  }
  const groups: Group[] = [];
  for (const { kind, label } of KINDS) {
    const hits = by.get(kind);
    if (!hits) continue;
    hits.sort((a, b) => b.score - a.score || b.item.at - a.item.at || a.item.title.localeCompare(b.item.title));
    groups.push({ kind, label, total: hits.length, hits, best: hits[0]!.score });
  }
  return groups.sort((a, b) => b.best - a.best);
}

/** What a group shows: the first five, or all when expanded. */
export function visible(g: Group, expanded: boolean): Hit[] {
  return expanded ? g.hits : g.hits.slice(0, GROUP_MAX);
}

/** `Show all 12`, or null when everything already shows. */
export function showAllLabel(g: Group, expanded: boolean): string | null {
  return !expanded && g.total > GROUP_MAX ? `Show all ${g.total}` : null;
}

export type Part = { text: string; hit: boolean };

/** Split a title so the parts that matched the query can be bold. Case and accent insensitive. */
export function highlight(title: string, q: string): Part[] {
  const toks = tokens(q);
  const { text, map } = foldMap(title);
  const on = new Array<boolean>(text.length).fill(false);
  for (const t of toks) {
    // Mark the best spot for the token: the first word start, else the first hit anywhere.
    let found = -1;
    for (let at = text.indexOf(t); at >= 0; at = text.indexOf(t, at + 1)) {
      if (found < 0) found = at;
      if (at === 0 || !isWordChar(text[at - 1]!)) { found = at; break; }
    }
    if (found >= 0) for (let k = found; k < found + t.length; k++) on[k] = true;
  }
  // Back to the original string: a char is bold when any folded char made from it is.
  const chars: { ch: string; hit: boolean }[] = [];
  let pos = 0;
  for (const ch of title) {
    let hit = false;
    for (let k = 0; k < map.length; k++) if (map[k] === pos && on[k]) { hit = true; break; }
    chars.push({ ch, hit });
    pos += ch.length;
  }
  const parts: Part[] = [];
  for (const { ch, hit } of chars) {
    const last = parts[parts.length - 1];
    if (last && last.hit === hit) last.text += ch;
    else parts.push({ text: ch, hit });
  }
  return parts;
}

/** The last six opened results, newest first, each once. */
export const RECENT_MAX = 6;
export function pushRecent<T extends { key: string }>(list: readonly T[], next: T): T[] {
  return [next, ...list.filter((r) => r.key !== next.key)].slice(0, RECENT_MAX);
}
