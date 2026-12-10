/**
 * Quick add: fixed phrases, no AI. Each phrase maps to one place in the app, and anything else
 * lands in notes. Pure: it reads a context and returns what it would do. English only in P1.
 */
import { formatTime } from '@/lib/format';
import { addDays, atMin, dayKey, minOf, type Day, type Ms } from '@/lib/time';

export type QuickHabit = { id: string; name: string; short: string };
export type QuickPerson = { id: string; name: string };

export type QuickIntent =
  | { kind: 'water'; ml: number }
  | { kind: 'squad'; name: string; personId: string | null; candidates: QuickPerson[] }
  | { kind: 'food'; place: 'Eating out' | 'Eating in' | 'Other'; food: string }
  | { kind: 'shopping'; item: string }
  | { kind: 'habit'; habitId: string; name: string }
  | { kind: 'idea'; text: string }
  | { kind: 'remind'; text: string; at: Ms; defaulted: boolean }
  | { kind: 'note'; text: string; reason: 'plain' | 'no-person' | 'no-habit'; missing?: string };

export type QuickCtx = {
  habits: readonly QuickHabit[];
  people: readonly QuickPerson[];
  glassMl: number;
  bottleMl: number;
  now: Ms;
  tz?: string;
};

export type QuickResult = { intent: QuickIntent | null; error: string | null };

/** The most water one entry can add. */
export const WATER_CAP_ML = 3000;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const num = (s: string) => Number(s.replace(',', '.'));
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, half: 0.5 };

const ok = (intent: QuickIntent): QuickResult => ({ intent, error: null });
const bad = (error: string): QuickResult => ({ intent: null, error });

/** Why an intent cannot be saved yet, or null. */
export function validate(i: QuickIntent): string | null {
  if (i.kind === 'water') {
    if (i.ml <= 0) return 'Add an amount above zero.';
    if (i.ml > WATER_CAP_ML) return 'That is a lot. Max 3 L at a time.';
  }
  return null;
}

function parseWater(s: string, ctx: QuickCtx): QuickResult | null {
  let m = s.match(/^(?:drank|drink|had|water)\s+(\d+(?:[.,]\d+)?)\s*(ml|l|litres?|liters?|glass(?:es)?|bottles?)?(?:\s+(?:of\s+)?water)?$/);
  if (m) {
    const n = num(m[1]);
    const u = m[2] ?? 'ml';
    const ml = u.startsWith('glass') ? n * ctx.glassMl : u.startsWith('bottle') ? n * ctx.bottleMl : u === 'ml' ? n : n * 1000;
    return ok({ kind: 'water', ml: Math.round(ml) });
  }
  m = s.match(/^(?:drank|had|drink) (half a|a half|a|an|one|two|three|four|five|\d+) (litres?|liters?|glass(?:es)?|bottles?)(?: of water)?$/);
  if (m) {
    const n = m[1].includes('half') ? 0.5 : (WORDS[m[1]] ?? Number(m[1]));
    const u = m[2];
    const unit = u.startsWith('glass') ? ctx.glassMl : u.startsWith('bottle') ? ctx.bottleMl : 1000;
    return ok({ kind: 'water', ml: Math.round(n * unit) });
  }
  return null;
}

/** The next time `h:m` happens after `now`, as an instant. `h` is 0 to 23. */
function nextAt(h: number, m: number, ctx: QuickCtx): Ms {
  const today = dayKey(ctx.now, ctx.tz);
  const t = atMin(today, h * 60 + m, ctx.tz);
  return t > ctx.now ? t : atMin(addDays(today, 1), h * 60 + m, ctx.tz);
}

function parseRemind(t: string, ctx: QuickCtx): QuickResult | null {
  const m = t.match(/^remind me to (.+?)(?:\s+(tomorrow))?(?:\s+(?:at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?|in\s+(an?|\d+)\s*(minutes?|mins?|hours?|hrs?|h)))?(?:\s+(tomorrow))?$/i);
  if (!m) return null;
  const text = cap(m[1].trim());
  const tomorrow = Boolean(m[2] || m[8]);
  const today = dayKey(ctx.now, ctx.tz);
  if (m[6]) {
    const n = /^an?$/i.test(m[6]) ? 1 : Number(m[6]);
    const mins = /^h/i.test(m[7]) ? n * 60 : n;
    if (mins <= 0 || mins > 7 * 24 * 60) return bad('That time does not exist.');
    return ok({ kind: 'remind', text, at: ctx.now + mins * 60_000, defaulted: false });
  }
  if (m[3] !== undefined) {
    const hh = Number(m[3]);
    const mm = m[4] === undefined ? 0 : Number(m[4]);
    const ap = m[5]?.toLowerCase();
    if (mm > 59 || hh > 23 || (ap && (hh < 1 || hh > 12))) return bad('That time does not exist.');
    if (ap) {
      const h24 = (hh % 12) + (ap === 'pm' ? 12 : 0);
      const at = tomorrow ? atMin(addDays(today, 1), h24 * 60 + mm, ctx.tz) : nextAt(h24, mm, ctx);
      return ok({ kind: 'remind', text, at, defaulted: false });
    }
    if (hh >= 13 || hh === 0) {
      const at = tomorrow ? atMin(addDays(today, 1), hh * 60 + mm, ctx.tz) : nextAt(hh, mm, ctx);
      return ok({ kind: 'remind', text, at, defaulted: false });
    }
    // 1 to 12 with no am or pm: the next time that clock reads that way.
    const pair = hh === 12 ? [12, 0] : [hh, hh + 12];
    const from = tomorrow ? atMin(addDays(today, 1), 0, ctx.tz) - 1 : ctx.now;
    const times = pair.flatMap((h) => [atMin(tomorrow ? addDays(today, 1) : today, h * 60 + mm, ctx.tz), atMin(addDays(today, tomorrow ? 2 : 1), h * 60 + mm, ctx.tz)]);
    const at = times.filter((x) => x > from).sort((a, b) => a - b)[0];
    return ok({ kind: 'remind', text, at, defaulted: false });
  }
  const at = tomorrow ? atMin(addDays(today, 1), 540, ctx.tz) : nextAt(9, 0, ctx);
  return ok({ kind: 'remind', text, at, defaulted: true });
}

function findPeople(name: string, people: readonly QuickPerson[]): QuickPerson[] {
  const want = fold(name);
  const first = want.split(' ')[0];
  const exact = people.filter((p) => fold(p.name) === want);
  if (exact.length) return exact;
  return people.filter((p) => fold(p.name).split(' ')[0] === first);
}

function findHabit(word: string, habits: readonly QuickHabit[]): QuickHabit | null {
  const w = fold(word);
  const exact = habits.filter((h) => fold(h.name) === w || fold(h.short) === w);
  if (exact.length === 1) return exact[0];
  if (w.length < 3) return null;
  const pre = habits.filter((h) => fold(h.name).startsWith(w) || fold(h.short).startsWith(w));
  return pre.length === 1 ? pre[0] : null;
}

/** Read one phrase. An empty phrase gives no intent and no error. */
export function parse(raw: string, ctx: QuickCtx): QuickResult {
  const t = raw.replace(/\s+/g, ' ').trim();
  const s = t.toLowerCase();
  if (!s) return { intent: null, error: null };

  const water = parseWater(s, ctx);
  if (water) return water;

  let m = t.match(/^(?:spoke|talked|talk|spoken) (?:to|with) (.+)$/i) ?? t.match(/^called (.+)$/i);
  if (m) {
    const name = m[1].trim();
    const hits = findPeople(name, ctx.people);
    if (hits.length === 0) return ok({ kind: 'note', text: t, reason: 'no-person', missing: cap(name) });
    return ok({ kind: 'squad', name: hits[0].name, personId: hits.length === 1 ? hits[0].id : null, candidates: hits });
  }
  m = t.match(/^ate (out|in)(?:,|:)?\s*(.*)$/i);
  if (m) return ok({ kind: 'food', place: m[1].toLowerCase() === 'out' ? 'Eating out' : 'Eating in', food: cap(m[2].trim()) });
  m = t.match(/^ate(?:,|:)?\s+(.+)$/i);
  if (m) return ok({ kind: 'food', place: 'Other', food: cap(m[1].trim()) });
  m = t.match(/^(?:buy|get|need) (.+)$/i);
  if (m) return ok({ kind: 'shopping', item: cap(m[1].trim()) });
  m = t.match(/^idea[:,-]?\s*(.+)$/i);
  if (m) return ok({ kind: 'idea', text: cap(m[1].trim()) });
  if (/^remind me to /i.test(t)) return parseRemind(t, ctx) ?? ok({ kind: 'note', text: t, reason: 'plain' });
  m = s.match(/^(.+?) (?:done|finished|complete|ticked)$/) ?? s.match(/^(?:did|done with|finished) (.+)$/);
  if (m) {
    const word = m[1].trim();
    const h = findHabit(word, ctx.habits);
    if (h) return ok({ kind: 'habit', habitId: h.id, name: h.name });
    return ok({ kind: 'note', text: t, reason: 'no-habit', missing: word });
  }
  return ok({ kind: 'note', text: t, reason: 'plain' });
}

/** When a reminder rings, in words: "today 5:00 pm", "tomorrow 9:00 am". */
export function whenText(at: Ms, nowMs: Ms, tz?: string): string {
  const day: Day = dayKey(at, tz);
  const today = dayKey(nowMs, tz);
  const word = day === today ? 'today' : day === addDays(today, 1) ? 'tomorrow' : day;
  return `${word} ${formatTime(minOf(at, tz))}`;
}

/** The "Goes to" line. `replaces` is the name of a meal slot that this phrase would overwrite. */
export function destination(i: QuickIntent, nowMs: Ms, opts: { replaces?: string | null; tz?: string } = {}): string {
  switch (i.kind) {
    case 'water': return `Water, ${i.ml} ml`;
    case 'squad': return i.personId ? `Squad, ${i.name}` : `Squad, which ${i.name.split(' ')[0]}?`;
    case 'food': return opts.replaces ? `Food, replaces ${opts.replaces.toLowerCase()}` : i.food ? `Food, ${i.food}` : `Food, ${i.place.toLowerCase()}`;
    case 'shopping': return `Shopping, ${i.item}`;
    case 'habit': return `The grind, ${i.name}`;
    case 'idea': return 'Ideas';
    case 'remind': return `Reminders, ${whenText(i.at, nowMs, opts.tz)}`;
    case 'note':
      return i.reason === 'no-person' ? `Notes (no ${i.missing} in Squad)` : i.reason === 'no-habit' ? `Notes (no habit called ${i.missing})` : 'Notes';
  }
}
