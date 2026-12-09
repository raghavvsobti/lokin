import { BIN_DAYS, type Block, type Note } from './store';

const DAY = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const startOfDay = (ts: number) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); return d.getTime(); };

export function clock(ts: number) {
  const d = new Date(ts);
  const h = d.getHours();
  return `${h % 12 === 0 ? 12 : h % 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/** Row trail: '9:12 pm' today, 'Sunday' this week, '12 Nov' before. */
export function whenLabel(ts: number) {
  const today = startOfDay(Date.now());
  if (ts >= today) return clock(ts);
  if (ts >= today - 6 * DAY) return WEEKDAYS[new Date(ts).getDay()];
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ` ${d.getFullYear()}` : ''}`;
}

/** Group heading for a note in the list. */
export function sectionOf(ts: number) {
  const today = startOfDay(Date.now());
  if (ts >= today) return 'Today';
  if (ts >= today - 7 * DAY) return 'Last 7 days';
  if (ts >= today - 30 * DAY) return 'Last 30 days';
  const d = new Date(ts);
  return d.getFullYear() === new Date().getFullYear() ? LONG_MONTHS[d.getMonth()] : String(d.getFullYear());
}

export function savedLabel(ts: number) {
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'Saved just now.';
  if (s < 3600) return `Saved ${Math.round(s / 60)} min ago.`;
  return `Saved ${whenLabel(ts)}.`;
}

export function checklistCount(n: Note) {
  let done = 0, all = 0;
  for (const b of n.blocks) if (b.type === 'check') for (const i of b.items) { all++; if (i.done) done++; }
  return { done, all };
}

export const hasOpenItems = (n: Note) => n.blocks.some((b) => b.type === 'check' && b.items.some((i) => !i.done));
export const isSketchOnly = (n: Note) => !!n.sketch?.length && !n.blocks.some((b) => b.type !== 'text' || b.text.trim());

function firstText(n: Note) {
  for (const b of n.blocks) if (b.type === 'text' && b.text.trim()) return b.text.trim().split('\n')[0];
  return '';
}

/** First line becomes the title when the title is empty. */
export function titleOf(n: Note) {
  return n.title.trim() || firstText(n) || 'New note';
}

/** Second line under the title in lists. */
export function subOf(n: Note, gallery = false) {
  if (n.deletedAt) return `Gone in ${Math.max(1, BIN_DAYS - Math.floor((Date.now() - n.deletedAt) / DAY))} days`;
  if (n.locked) return 'Fingerprint to open';
  if (isSketchOnly(n)) return 'Sketch';
  const { done, all } = checklistCount(n);
  if (all) return gallery ? `${done} of ${all} done` : `Checklist, ${done} of ${all} done`;
  const ft = n.title.trim() ? firstText(n) : n.blocks.filter((b) => b.type === 'text').map((b) => (b.type === 'text' ? b.text.trim() : '')).filter(Boolean)[1] ?? '';
  if (ft) return ft;
  if (n.blocks.some((b) => b.type === 'table')) return 'Table';
  if (n.blocks.some((b) => b.type === 'image')) return 'Photo';
  if (n.blocks.some((b) => b.type === 'audio')) return 'Recording';
  return 'No more text';
}

function blockText(b: Block, notes: Note[]): string {
  switch (b.type) {
    case 'text': {
      const pre = b.list === 'Bullets' ? '- ' : b.list === 'Numbers' ? '1. ' : b.list === 'Quote' ? '> ' : b.style === 'Title' ? '# ' : b.style === 'Heading' ? '## ' : '';
      return b.text.split('\n').map((l) => pre + l).join('\n');
    }
    case 'check': return b.items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.text}`).join('\n');
    case 'table': return b.rows.map((r, i) => `| ${r.join(' | ')} |${i === 0 ? `\n|${r.map(() => ' --- |').join('')}` : ''}`).join('\n');
    case 'file': return `[File: ${b.name}${b.info ? `, ${b.info}` : ''}]`;
    case 'image': return `[${b.caption || 'Photo'}]`;
    case 'audio': return `[Recording, ${Math.round(b.secs)} s]`;
    case 'link': { const t = notes.find((x) => x.id === b.noteId); return t ? `[Note: ${titleOf(t)}]` : ''; }
  }
}

/** Markdown for sharing and Copy for AI. */
export function toMarkdown(n: Note, notes: Note[]) {
  const tags = n.tags.length ? `\n${n.tags.map((t) => `#${t}`).join(' ')}` : '';
  return `# ${titleOf(n)}${tags}\n\n${n.blocks.map((b) => blockText(b, notes)).filter(Boolean).join('\n\n')}`;
}

/** Everything searchable in a note: title, text, items, cells, tags, file and scan names. */
export function haystack(n: Note) {
  const parts = [n.title, ...n.tags.map((t) => `#${t}`)];
  for (const b of n.blocks) {
    if (b.type === 'text') parts.push(b.text);
    if (b.type === 'check') parts.push(...b.items.map((i) => i.text));
    if (b.type === 'table') parts.push(...b.rows.flat());
    if (b.type === 'file') parts.push(b.name);
    if (b.type === 'image') parts.push(b.caption);
  }
  if (n.sketch?.length) parts.push('sketch');
  return parts.join('\n').toLowerCase();
}

export function matches(n: Note, q: string) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  if (n.locked) return n.title.toLowerCase().includes(s);
  return haystack(n).includes(s);
}
