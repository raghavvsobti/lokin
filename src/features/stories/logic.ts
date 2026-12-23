import { firstName } from '@/features/squad/logic';
import { localePrefs, plural } from '@/lib/format';
import type { MediaRef } from '@/lib/media';
import { daysInMonth, dayKey, parseDay, type Day } from '@/lib/time';
import type { Story, StoryWhen } from './store';

type Named = { id: string; name: string };

export const DEFAULT_TAGS = ['Travel', 'Family', 'Funny', 'Friends', 'Love', 'Work', 'Childhood'] as const;

/** The names of the people on a story, in the order saved. People who are gone are left out. */
export const namesOf = (s: Pick<Story, 'people'>, people: readonly Named[]): string[] =>
  s.people.flatMap((id) => { const p = people.find((x) => x.id === id); return p ? [p.name] : []; });

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `22 Nov 2025`, `Nov 2025` or `2025` in the person's locale. Plain English when Intl cannot do it. */
function part(d: Day, style: 'day' | 'month' | 'year'): string {
  const { y, m, d: dd } = parseDay(d);
  const opts: Intl.DateTimeFormatOptions = style === 'day' ? { day: 'numeric', month: 'short', year: 'numeric' } : style === 'month' ? { month: 'short', year: 'numeric' } : { year: 'numeric' };
  try {
    return new Intl.DateTimeFormat(localePrefs().locale, { ...opts, timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, dd)));
  } catch {
    return style === 'day' ? `${dd} ${MONTHS[m - 1]} ${y}` : style === 'month' ? `${MONTHS[m - 1]} ${y}` : String(y);
  }
}

const wholeMonth = (from: Day, to: Day): boolean => {
  const a = parseDay(from);
  const b = parseDay(to);
  return a.d === 1 && b.d === daysInMonth(b.y, b.m);
};

/**
 * When it happened. A day reads `22 Nov 2025`. A stretch that fills whole months reads `Nov 2025`, `Dec 2024 to Jan 2025`,
 * or `2019` for a whole year. Any other stretch reads `22 Nov 2025 to 3 Dec 2025`. No date reads as an empty string.
 */
export function whenText(when: StoryWhen): string {
  if (!when) return '';
  const { from, to } = when;
  if (!to || to === from) return part(from, 'day');
  const a = parseDay(from);
  const b = parseDay(to);
  if (wholeMonth(from, to)) {
    if (a.y === b.y && a.m === 1 && b.m === 12) return part(from, 'year');
    if (a.y === b.y && a.m === b.m) return part(from, 'month');
    return `${part(from, 'month')} to ${part(to, 'month')}`;
  }
  return `${part(from, 'day')} to ${part(to, 'day')}`;
}

/** The first `n` characters of `body` on one line, cut after a whole word, with an ellipsis when it was cut. */
export function excerpt(body: string, n: number): string {
  const flat = body.replace(/\s+/g, ' ').trim();
  if (flat.length <= n) return flat;
  const cut = flat.slice(0, n);
  const atWord = /\s/.test(flat[n] ?? '');
  const out = atWord ? cut : cut.replace(/\s+\S*$/, '');
  return `${(out || cut).replace(/[\s,;:.\-]+$/, '')}…`;
}

/** Stories whose title, body, place, a person's name or a tag contains every word of `query`. A blank query keeps all. */
export function searchStories(list: readonly Story[], query: string, people: readonly Named[]): Story[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [...list];
  return list.filter((s) => {
    const hay = `${s.title} ${s.body} ${s.place ?? ''} ${namesOf(s, people).join(' ')} ${s.tags.join(' ')}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** Stories with this tag, any case. No tag keeps all. */
export const filterByTag = (list: readonly Story[], tag: string | null | undefined): Story[] =>
  tag ? list.filter((s) => s.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) : [...list];

/** Newest first by when it happened, then newest saved. A story with no date goes by the day it was saved. */
export function sortStories(list: readonly Story[]): Story[] {
  const key = (s: Story): string => s.when?.from ?? dayKey(s.createdAt);
  return [...list].sort((a, b) => (key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : b.createdAt - a.createdAt));
}

/** The tags in use, most used first, then A to Z. */
export function tagsInUse(list: readonly Story[]): string[] {
  const count = new Map<string, { tag: string; n: number }>();
  for (const s of list) for (const t of s.tags) {
    const k = t.toLowerCase();
    const row = count.get(k);
    if (row) row.n += 1; else count.set(k, { tag: t, n: 1 });
  }
  return [...count.values()].sort((a, b) => b.n - a.n || a.tag.localeCompare(b.tag)).map((r) => r.tag);
}

/** Card colours, by the first tag. The same tag always gets the same colour. */
export const TAG_COLORS = ['pop', 'rose', 'sky', 'butter', 'sand', 'mint'] as const;
export type TagColor = (typeof TAG_COLORS)[number];
const KNOWN: Record<string, TagColor> = { travel: 'sky', family: 'butter', funny: 'rose', friends: 'mint', love: 'pop', work: 'sand', childhood: 'rose' };
export function tagColor(tag: string | undefined): TagColor | null {
  if (!tag) return null;
  const k = tag.trim().toLowerCase();
  if (KNOWN[k]) return KNOWN[k];
  let h = 0;
  for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return TAG_COLORS[h % TAG_COLORS.length]!;
}

/** `with Asha, Kabir · 3 photos · 1 video`. Parts that are missing leave out. */
export function bottomLine(s: Pick<Story, 'people' | 'media'>, people: readonly Named[]): string {
  const first = namesOf(s, people).map(firstName);
  const photos = s.media.filter((m) => m.kind === 'photo').length;
  const videos = s.media.filter((m) => m.kind === 'video').length;
  return [first.length ? `with ${first.join(', ')}` : null, photos ? plural(photos, 'photo') : null, videos ? plural(videos, 'video') : null].filter(Boolean).join(' · ');
}

/** `22 Nov 2025 · Fujairah`, with what is missing left out. */
export const whenPlace = (s: Pick<Story, 'when' | 'place'>): string => [whenText(s.when), s.place?.trim()].filter(Boolean).join(' · ');

/** The image shown first: the chosen cover, else the first photo. A video is never a cover unless it was chosen. */
export function coverOf(s: Pick<Story, 'media' | 'cover'>): MediaRef | undefined {
  return s.media.find((m) => m.id === s.cover) ?? s.media.find((m) => m.kind === 'photo');
}

/** The text a story is shared as: title, the when and place line, the body, then `Saved in Betterish`. */
export function shareText(s: Pick<Story, 'title' | 'body' | 'when' | 'place'>, peopleNames: readonly string[] = []): string {
  const line = whenPlace(s);
  const withWho = peopleNames.length ? `with ${peopleNames.map(firstName).join(', ')}` : '';
  const sub = [line, withWho].filter(Boolean).join(' · ');
  return [s.title, ...(sub ? ['', sub] : []), '', s.body, '', 'Saved in Betterish'].join('\n');
}

/** The first and last day of a set of days, as a story date. A single day has no `to`. */
export function rangeOf(days: readonly Day[]): StoryWhen {
  if (!days.length) return null;
  const sorted = [...days].sort();
  const from = sorted[0]!;
  const to = sorted[sorted.length - 1]!;
  return to === from ? { from } : { from, to };
}

type MemoryLike = { id: string; text: string; day: Day; people: string[]; place?: string; media: MediaRef[]; journalDay?: Day };

/**
 * Start a story from memories. The body is their texts oldest first, joined by blank lines. People are the union, the
 * date runs from the first to the last day, and the media are the same refs the memories hold (nothing is copied).
 */
export function fromMemories(picked: readonly MemoryLike[]): { body: string; people: string[]; when: StoryWhen; media: MediaRef[]; place?: string; memoryIds: string[]; journalDays: Day[] } {
  const ordered = [...picked].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const seen = new Set<string>();
  const media = ordered.flatMap((m) => m.media).filter((m) => (seen.has(m.id) ? false : (seen.add(m.id), true)));
  return {
    body: ordered.map((m) => m.text.trim()).join('\n\n'),
    people: [...new Set(ordered.flatMap((m) => m.people))],
    when: rangeOf(ordered.map((m) => m.day)),
    media,
    place: ordered.find((m) => m.place?.trim())?.place?.trim(),
    memoryIds: ordered.map((m) => m.id),
    journalDays: [...new Set(ordered.flatMap((m) => (m.journalDay ? [m.journalDay] : [])))].sort(),
  };
}

/**
 * Of the media a story let go of, the ones whose files can be deleted: not still on the story and not used by anything
 * else (a memory or another story). `inUse` lists every other holder's refs.
 */
export function deletableMedia(gone: readonly MediaRef[], keep: readonly MediaRef[], inUse: readonly MediaRef[]): MediaRef[] {
  const busy = new Set([...keep, ...inUse].map((m) => m.path));
  return gone.filter((m) => !busy.has(m.path));
}
