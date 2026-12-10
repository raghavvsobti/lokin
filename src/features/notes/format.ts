import { formatDay, formatTime, localePrefs, plural } from '@/lib/format';
import { activeTz, dayKey, diffDays, minOf, now as clockNow, parseDay, weekday, type Day, type Ms } from '@/lib/time';
import { BIN_DAYS, type Attachment, type Block, type Note, type SortKey } from './store';

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** `Sunday` for a day, in the device language when Intl has it. */
function weekdayName(d: Day): string {
  try {
    const { y, m, d: dd } = parseDay(d);
    return new Intl.DateTimeFormat(localePrefs().locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, dd)));
  } catch {
    return DAY_NAMES[weekday(d)];
  }
}

/** `November` for a month number 1 to 12. */
function monthName(m: number): string {
  try {
    return new Intl.DateTimeFormat(localePrefs().locale, { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2000, m - 1, 1)));
  } catch {
    return MONTH_NAMES[m - 1];
  }
}

/** Row trail: `9:12 pm` today, `Sunday` this week, `12 Nov` before, with the year when it is not this one. */
export function whenLabel(ts: Ms, at: Ms = clockNow()): string {
  const d = dayKey(ts);
  const age = diffDays(d, dayKey(at));
  if (age <= 0) return formatTime(minOf(ts));
  if (age < 7) return weekdayName(d);
  const y = parseDay(d).y;
  return y === parseDay(dayKey(at)).y ? formatDay(d, 'short') : `${formatDay(d, 'short')} ${y}`;
}

/**
 * Group heading for a note in a list, by calendar days (not milliseconds, so a daylight saving change
 * cannot move a note): Today, Last 7 days (1 to 7 days ago), Last 30 days, a month of this year, a year.
 */
export function sectionOf(ts: Ms, at: Ms = clockNow(), tz: string = activeTz()): string {
  const d = dayKey(ts, tz);
  const t = dayKey(at, tz);
  const age = diffDays(d, t);
  if (age <= 0) return 'Today';
  if (age <= 7) return 'Last 7 days';
  if (age <= 30) return 'Last 30 days';
  const from = parseDay(d);
  return from.y === parseDay(t).y ? monthName(from.m) : String(from.y);
}

/** The meta line under a note: `Saved just now.` right after a write, then the time. */
export function savedLabel(ts: Ms, at: Ms = clockNow()): string {
  if (at - ts < 60_000) return 'Saved just now.';
  const d = dayKey(ts);
  return dayKey(at) === d ? `Saved ${formatTime(minOf(ts))}.` : `Saved ${formatDay(d, 'short')}.`;
}

/** Days left before a binned note is deleted for good, 1 to 30. */
export function daysInBin(n: Pick<Note, 'binnedAt'>, at: Ms = clockNow()): number {
  if (!n.binnedAt) return BIN_DAYS;
  return Math.max(1, BIN_DAYS - diffDays(dayKey(n.binnedAt), dayKey(at)));
}

export function checklistCount(n: Pick<Note, 'blocks'>) {
  let done = 0, all = 0;
  for (const b of n.blocks ?? []) if (b.type === 'check') for (const i of b.items) { all++; if (i.done) done++; }
  return { done, all };
}

export const hasOpenItems = (n: Pick<Note, 'blocks'>) => (n.blocks ?? []).some((b) => b.type === 'check' && b.items.some((i) => !i.done));

/** A note that holds only drawings. */
export const isSketchOnly = (n: Pick<Note, 'blocks'>) =>
  (n.blocks ?? []).some((b) => b.type === 'sketch') && !(n.blocks ?? []).some((b) => b.type !== 'sketch' && !(b.type === 'text' && !b.text.trim()));

function firstText(n: Note) {
  for (const b of n.blocks) if (b.type === 'text' && b.text.trim()) return b.text.trim().split('\n')[0];
  return '';
}

/** First line becomes the title when the title is empty. */
export function titleOf(n: Note) {
  return n.title.trim() || firstText(n) || 'New note';
}

/** Second line under the title in lists. */
export function subOf(n: Note, gallery = false, atts: readonly Attachment[] = [], at: Ms = clockNow()) {
  if (n.binnedAt) return `Gone in ${plural(daysInBin(n, at), 'day')}`;
  if (n.locked) return 'Opens with your phone lock';
  if (isSketchOnly(n)) return 'Sketch';
  const { done, all } = checklistCount(n);
  if (all) return gallery ? `${done} of ${all} done` : `Checklist, ${done} of ${all} done`;
  const texts = n.blocks.filter((b): b is Extract<Block, { type: 'text' }> => b.type === 'text').map((b) => b.text.trim()).filter(Boolean);
  const ft = n.title.trim() ? texts[0] : texts[1];
  if (ft) return ft.split('\n')[0];
  if (n.blocks.some((b) => b.type === 'table')) return 'Table';
  const kinds = new Set(n.blocks.flatMap((b) => (b.type === 'attach' ? [atts.find((a) => a.id === b.attachmentId)?.kind] : [])));
  if (kinds.has('image') || kinds.has('scan')) return 'Photo';
  if (kinds.has('audio')) return 'Recording';
  if (kinds.has('file')) return 'File';
  return 'No more text';
}

/** `Milk, Eggs` style tags: lower case, no leading #, spaces become hyphens, at most 30 characters. */
export function normTag(raw: string): string {
  return raw.trim().replace(/^#+/, '').trim().toLowerCase().replace(/\s+/g, '-').slice(0, 30).replace(/-+$/, '');
}

/** Tags used by live notes, most used first, ties by name. */
export function tagCounts(notes: readonly Note[]): [string, number][] {
  const count = new Map<string, number>();
  for (const n of notes) {
    if (n.deletedAt !== null || n.binnedAt) continue;
    for (const t of new Set(n.tags.map(normTag))) if (t) count.set(t, (count.get(t) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/* ---------- markdown ---------- */

function blockText(b: Block, numbered: number, notes: readonly Note[], atts: readonly Attachment[]): string {
  switch (b.type) {
    case 'text': {
      const pre = b.list === 'Bullets' ? '- ' : b.list === 'Numbers' ? `${numbered}. ` : b.list === 'Quote' ? '> ' : b.style === 'Title' ? '# ' : b.style === 'Heading' ? '## ' : '';
      return b.text.split('\n').map((l) => pre + l).join('\n');
    }
    case 'check': return b.items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`).join('\n');
    case 'table': return b.rows.map((r, i) => `| ${r.join(' | ')} |${i === 0 ? `\n|${r.map(() => ' --- |').join('')}` : ''}`).join('\n');
    case 'attach': {
      const a = atts.find((x) => x.id === b.attachmentId);
      if (!a) return '';
      if (a.kind === 'audio') return `[Recording, ${Math.round(a.secs ?? 0)} s]`;
      if (a.kind === 'file') return `[File: ${a.name}${a.info ? `, ${a.info}` : ''}]`;
      return `[${a.caption || 'Photo'}]`;
    }
    case 'sketch': return '[Sketch]';
    case 'link': { const t = notes.find((x) => x.id === b.noteId && x.deletedAt === null && !x.binnedAt); return t ? `[Note: ${titleOf(t)}]` : '[Deleted note]'; }
  }
}

/** Markdown for sharing and Copy for AI. A list marker is written once, numbers count a run of numbered paragraphs. */
export function toMarkdown(n: Note, notes: readonly Note[] = [], atts: readonly Attachment[] = []): string {
  const tags = n.tags.length ? `\n${n.tags.map((t) => `#${t}`).join(' ')}` : '';
  let run = 0;
  const parts = n.blocks.map((b) => {
    run = b.type === 'text' && b.list === 'Numbers' ? run + 1 : 0;
    return blockText(b, run, notes, atts);
  });
  return `# ${titleOf(n)}${tags}\n\n${parts.filter(Boolean).join('\n\n')}`;
}

/* ---------- search ---------- */

type Hay = { u: Ms; extra: string; text: string };
const cache = new Map<string, Hay>();

/** Everything searchable in a note: title, text, items, cells, tags and file names. Lower case, cached by `updatedAt`. */
export function haystack(n: Note, extra = ''): string {
  const hit = cache.get(n.id);
  if (hit && hit.u === n.updatedAt && hit.extra === extra) return hit.text;
  const parts = [n.title, ...n.tags.map((t) => `#${t}`), extra];
  for (const b of n.blocks ?? []) {
    if (b.type === 'text') parts.push(b.text);
    if (b.type === 'check') parts.push(...b.items.map((i) => i.text));
    if (b.type === 'table') parts.push(...b.rows.flat());
  }
  const text = parts.join('\n').toLowerCase();
  cache.set(n.id, { u: n.updatedAt, extra, text });
  return text;
}

/** Locked notes match by title only. */
export function matches(n: Note, q: string, extra = ''): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  if (n.locked) return n.title.toLowerCase().includes(s);
  return haystack(n, extra).includes(s);
}

/** Notes that match, with their file names counted. */
export function searchNotes(notes: readonly Note[], atts: readonly Attachment[], q: string): Note[] {
  const s = q.trim();
  if (!s) return [...notes];
  const names = new Map<string, string>();
  for (const a of atts) if (a.deletedAt === null) names.set(a.noteId, `${names.get(a.noteId) ?? ''}\n${a.name}\n${a.caption}\n${a.ocrText ?? ''}`);
  return notes.filter((n) => matches(n, s, names.get(n.id) ?? ''));
}

/** A short piece of text around the first match, split so the term can be drawn bold. Null when the match is not in the text. */
export function snippet(n: Note, q: string, len = 60): { before: string; hit: string; after: string } | null {
  const s = q.trim().toLowerCase();
  if (!s || n.locked) return null;
  const text: string[] = [];
  for (const b of n.blocks) {
    if (b.type === 'text') text.push(b.text);
    if (b.type === 'check') text.push(...b.items.map((i) => i.text));
    if (b.type === 'table') text.push(...b.rows.flat());
  }
  const flat = text.join(' ').replace(/\s+/g, ' ');
  const at = flat.toLowerCase().indexOf(s);
  if (at < 0) return null;
  const room = Math.max(0, len - s.length);
  const lead = Math.min(at, Math.floor(room / 2));
  const start = at - lead;
  const end = Math.min(flat.length, at + s.length + (room - lead));
  return {
    before: `${start > 0 ? '…' : ''}${flat.slice(start, at)}`,
    hit: flat.slice(at, at + s.length),
    after: `${flat.slice(at + s.length, end)}${end < flat.length ? '…' : ''}`,
  };
}

/* ---------- sort ---------- */

/** Pinned first, then by the chosen sort. Ties keep a stable order by id. */
export function sortNotes(notes: readonly Note[], sort: SortKey): Note[] {
  const by: Record<SortKey, (a: Note, b: Note) => number> = {
    edited: (a, b) => b.updatedAt - a.updatedAt,
    oldest: (a, b) => a.updatedAt - b.updatedAt,
    created: (a, b) => b.createdAt - a.createdAt,
    title: (a, b) => titleOf(a).localeCompare(titleOf(b)),
  };
  return [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned) || by[sort](a, b) || a.id.localeCompare(b.id));
}
