import { registry } from '@/lib/registry';
import type { StoreName } from '@/lib/store';
import { dayKey, minOf } from '@/lib/time';
import { formatTime } from '@/lib/format';

/**
 * What Flick may see. An area is one store. The list is an allow list: a store that is not on it
 * does not exist for Flick, so a new feature is hidden until someone adds it here on purpose.
 */
export type AreaDef = { key: StoreName; name: string; /** What is inside, for the model. */ has: string; /** Record lists it may edit or delete from. */ edit: readonly string[] };

export const AREAS: readonly AreaDef[] = [
  { key: 'habits', name: 'The grind', has: 'habits (time and end are minutes after midnight, days are Monday first), ticks per day', edit: ['habits'] },
  { key: 'tasks', name: 'Tasks and reminders', has: 'todos with steps, reminders', edit: ['todos', 'reminders'] },
  { key: 'alarms', name: 'Alarms', has: 'alarms', edit: ['alarms'] },
  { key: 'calendar', name: 'Calendar', has: 'events, fasts', edit: ['events', 'fasts'] },
  { key: 'lists', name: 'Shopping, wishlist, trips', has: 'shop (shopping), wish (wishlist), trips with packing items', edit: ['shop', 'wish', 'trips'] },
  { key: 'goals', name: 'Goals', has: 'goals, progress logs', edit: ['goals'] },
  { key: 'water', name: 'Water', has: 'entries in ml, goal history', edit: ['entries'] },
  { key: 'glow', name: 'Meals, sleep and sick days', has: 'meals, illnesses, body (sleep minutes and steps by day), emergency card', edit: ['meals'] },
  { key: 'checkin', name: 'Check-in', has: 'what was eaten and drunk by day', edit: [] },
  { key: 'sips', name: 'Coffee and tea', has: 'cups with caffeine', edit: ['cups'] },
  { key: 'gym', name: 'Gym', has: 'weekly plan (days), sessions with sets', edit: [] },
  { key: 'medicine', name: 'Medicine', has: 'medicines and doses. Read only', edit: [] },
  { key: 'journal', name: 'Journal and mood', has: 'entries: one page and a mood a day', edit: ['entries'] },
  { key: 'memories', name: 'Memories', has: 'memories', edit: ['memories'] },
  { key: 'stories', name: 'Stories', has: 'stories they tell', edit: ['stories'] },
  { key: 'manifest', name: 'Manifest', has: 'manifestations and sessions', edit: [] },
  { key: 'zen', name: 'Zen mode', has: 'meditation sessions and log', edit: [] },
  { key: 'reading', name: 'Reading', has: 'books, pages read by day', edit: ['books'] },
  { key: 'cards', name: 'Flash cards', has: 'decks, cards (front, back, dueDay)', edit: ['cards', 'decks'] },
  { key: 'words', name: 'Word drop', has: 'saved words', edit: [] },
  { key: 'grow', name: 'Skills', has: 'skills, hours logged, topics', edit: ['skills', 'topics'] },
  { key: 'squad', name: 'Squad', has: 'people (birthday months count from 0), calls', edit: ['people'] },
  { key: 'kids', name: 'Kids', has: 'kids', edit: ['kids'] },
  { key: 'wardrobe', name: 'Wardrobe', has: 'items (clothes), wears, fits (outfits)', edit: ['items'] },
  { key: 'supplies', name: 'Supplies', has: 'items that run out, purchases', edit: ['items'] },
  { key: 'gadgets', name: 'Gadgets', has: 'items with warranty, services', edit: ['items'] },
  { key: 'car', name: 'Car', has: 'vehicles, odometer readings, service visits', edit: [] },
  { key: 'home', name: 'Home', has: 'chores, warranties', edit: ['chores'] },
  { key: 'salon', name: 'Haircuts', has: 'visits', edit: [] },
  { key: 'screentime', name: 'Screen time', has: 'app usage by day, limits', edit: [] },
  { key: 'scrolllock', name: 'Scroll lock', has: 'limit on Reels and Shorts, mode', edit: [] },
  { key: 'today', name: 'Modes', has: 'sick, travel and rest days', edit: [] },
];

/** Never readable and never offered: named so the screen can say it, and so a test can hold it. */
export const SEALED = ['notes', 'vault', 'private', 'capsule', 'auth', 'account'] as const;

/** Things a model has no use for: ids on other phones, phone numbers, handles, files, shapes on screen. */
const DROP = new Set(['createdAt', 'updatedAt', 'deletedAt', 'phone', 'phones', 'insta', 'contactId', 'contactIds', 'linkId', 'photoUri', 'legacyPicture', 'photoFocus', 'contacts', 'notifIds', 'gifs', 'gifsAt', 'order', 'link_id', 'noteId', 'vaultDocId', 'ticketDocId', 'sourceId']);
const TEXT_CAP = 500;
const MS_MIN = 1_000_000_000_000;

export const visible = (hide: readonly string[]): AreaDef[] => AREAS.filter((a) => !hide.includes(a.key) && registry.has(a.key));

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** A stored photo, recording or file. */
const isMedia = (v: unknown): boolean => isObj(v) && typeof v.path === 'string' && typeof v.mime === 'string';

/** An instant as local words, so the model never does time zone maths. */
export const stamp = (ms: number): string => `${dayKey(ms)} ${formatTime(minOf(ms))}`;

/** A record as the model sees it: no empty fields, no files, no phone numbers, instants in words. */
export function slim(v: unknown, depth = 0): unknown {
  if (v === null || v === undefined || v === '') return undefined;
  if (typeof v === 'number') return v > MS_MIN ? stamp(v) : v;
  if (typeof v === 'string') return v.length > TEXT_CAP ? `${v.slice(0, TEXT_CAP)} (cut)` : v;
  if (typeof v === 'boolean') return v;
  if (isMedia(v)) return '(photo or file)';
  if (depth > 4) return undefined;
  if (Array.isArray(v)) {
    const out = v.filter((x) => !(isObj(x) && typeof x.deletedAt === 'number')).map((x) => slim(x, depth + 1)).filter((x) => x !== undefined);
    return out.length ? out.slice(0, 60) : undefined;
  }
  if (!isObj(v)) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v)) {
    if (DROP.has(k)) continue;
    const s = slim(x, depth + 1);
    if (s !== undefined) out[k] = s;
  }
  return Object.keys(out).length ? out : undefined;
}

type Row = Record<string, unknown> & { id: string; updatedAt?: number; deletedAt?: number | null };
const isRows = (v: unknown): v is Row[] => Array.isArray(v) && v.length > 0 && v.every((x) => isObj(x) && typeof x.id === 'string');

/** Live records of one list in an area, newest change first. */
export function rowsOf(area: string, list: string): Row[] {
  const snap = registry.get(area as StoreName)?.snapshot() as Record<string, unknown> | undefined;
  const v = snap?.[list];
  if (!isRows(v)) return [];
  return v.filter((r) => r.deletedAt === null || r.deletedAt === undefined).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

/** What the `look` tool returns. `find` keeps records that mention it. */
export function look(area: string, opts: { hide: readonly string[]; find?: string; limit?: number }): string {
  const def = visible(opts.hide).find((a) => a.key === area);
  if (!def) return `No area called ${area}, or it is switched off. Areas: ${visible(opts.hide).map((a) => a.key).join(', ')}.`;
  const snap = registry.get(def.key)?.snapshot() as Record<string, unknown>;
  const limit = Math.max(1, Math.min(100, Math.round(opts.limit ?? 25)));
  const want = opts.find?.trim().toLowerCase();
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(snap)) {
    if (DROP.has(k)) continue;
    if (Array.isArray(v) && v.some((x) => isObj(x) && 'id' in x)) {
      const all = rowsOf(def.key, k).map((r) => slim(r)).filter((r) => !want || JSON.stringify(r).toLowerCase().includes(want));
      if (all.length) out[k] = all.length > limit ? { total: all.length, newest: all.slice(0, limit) } : all;
    } else if (!want) {
      const s = slim(v);
      if (s !== undefined) out[k] = s;
    }
  }
  return Object.keys(out).length ? JSON.stringify(out) : want ? `Nothing in ${def.key} mentions "${opts.find}".` : `${def.name} is empty.`;
}

/* ---------- edits ---------- */

/** Fields with a fixed set of values. Anything else in them would break the screen that shows it. */
const ENUMS: Record<string, readonly string[]> = {
  'tasks.todos.priority': ['Low', 'Medium', 'High'],
  'tasks.reminders.repeat': ['Never', 'Every day', 'Every week', 'Every month', 'Every year'],
  'tasks.reminders.style': ['Silent', 'Notification', 'Alarm'],
  'tasks.reminders.list': ['Home', 'Work', 'Personal', 'Errands'],
  'tasks.reminders.nudge': ['None', '5 min before', '10 min before', '30 min before', '1 hour before'],
  'tasks.reminders.snooze': ['5 min', '10 min', '30 min', '1 hour'],
  'alarms.alarms.style': ['Silent', 'Notification', 'Alarm'],
  'calendar.events.kind': ['Plan', 'Flight', 'Day off'],
  'calendar.events.repeat': ['Never', 'Every day', 'Every week', 'Every month', 'Every year'],
  'calendar.events.remind': ['None', 'At the time', '1 hour before', 'Evening before', 'Morning of'],
  'calendar.fasts.have': ['Fruit', 'Water', 'No water'],
  'lists.wish.priority': ['High', 'Medium', 'Low'],
  'goals.goals.area': ['Body', 'Soul', 'Me'],
  'glow.meals.slot': ['Breakfast', 'Lunch', 'Snacks', 'Dinner'],
  'glow.meals.place': ['Eating in', 'Eating out', 'Other'],
  'journal.entries.mood': ['Good', 'Okay', 'Low'],
  'squad.people.rel': ['Friend', 'Family', 'Relative', 'Work'],
  'squad.people.pronoun': ['her', 'him', 'them'],
  'wardrobe.items.cat': ['Jacket', 'Shirt', 'Jeans', 'Shoes', 'Other'],
  'wardrobe.items.season': ['Winter', 'Summer', 'Monsoon', 'All year'],
};
/** Fields only the app itself may write: links between records, computed values, and kinds other fields depend on. */
const FIXED = /^(id|kind|ping|to|source|trigger|status|icon|activeFrom|flameFrom|archivedAt|filledAt|startDay|seg|short)$|Id$|Ids$|At$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_FIELDS = /^(due|dueDay|date|day|from|until|boughtOn|washUntil)$/;
/** Fields that are empty until filled, with the type they take, so a null can be set. */
const NULLABLE: Record<string, 'string' | 'number'> = { due: 'string', dueDay: 'string', time: 'number', estimateMin: 'number', everyDays: 'number', mood: 'string', city: 'string', note: 'string', ideas: 'string', lastGift: 'string', sizes: 'string', line: 'string', wish: 'string', callAs: 'string', boughtOn: 'string' };

/** Check a patch against the record it changes. Returns the clean patch, or why not. */
export function checkPatch(area: string, list: string, row: Record<string, unknown>, fields: Record<string, unknown>): { ok: true; patch: Record<string, unknown> } | { ok: false; why: string } {
  const patch: Record<string, unknown> = {};
  const no = (why: string) => ({ ok: false as const, why });
  for (const [k, v] of Object.entries(fields)) {
    const have = row[k];
    if (FIXED.test(k)) return no(`${k} cannot be changed.`);
    if (!(k in row) && !(k in NULLABLE)) return no(`There is no field ${k}. Fields: ${Object.keys(row).filter((x) => !FIXED.test(x) && !DROP.has(x)).join(', ')}.`);
    if (v === null) {
      if (!(k in NULLABLE)) return no(`${k} cannot be empty.`);
      patch[k] = NULLABLE[k] === 'number' || DAY_FIELDS.test(k) || k === 'mood' ? null : '';
      continue;
    }
    const allowed = ENUMS[`${area}.${list}.${k}`];
    if (allowed) {
      if (typeof v !== 'string' || !allowed.includes(v)) return no(`${k} must be one of: ${allowed.join(', ')}.`);
      patch[k] = v;
      continue;
    }
    const type = have === null || have === undefined ? NULLABLE[k] : typeof have;
    if (Array.isArray(have)) {
      const sample = typeof have[0];
      if (!Array.isArray(v) || (have.length > 0 && !['string', 'number', 'boolean'].includes(sample)) || !v.every((x) => typeof x === (have.length ? sample : 'string'))) return no(`${k} must be a plain list like the one it has.`);
      if (k === 'days' && v.length !== 7) return no('days needs seven true or false values, Monday first.');
      patch[k] = v;
      continue;
    }
    if (isObj(have) || !type || typeof v !== type) return no(`${k} cannot be changed this way.`);
    if (typeof v === 'number' && !Number.isFinite(v)) return no(`${k} must be a number.`);
    if (typeof v === 'number' && /^(time|end|timeMin|endMin)$/.test(k) && (v < 0 || v > 1439 || !Number.isInteger(v))) return no(`${k} is minutes after midnight, 0 to 1439.`);
    if (typeof v === 'string' && DAY_FIELDS.test(k) && !DAY.test(v)) return no(`${k} must be a date like 2026-12-31.`);
    if (typeof v === 'string' && /^(name|title|label)$/.test(k) && !v.trim()) return no(`${k} cannot be empty.`);
    patch[k] = typeof v === 'string' ? v.slice(0, 5000) : v;
  }
  return Object.keys(patch).length ? { ok: true, patch } : no('Nothing to change.');
}

/** Write one record back into its store. */
export function writeRow(area: string, list: string, id: string, change: (r: Row) => Row): void {
  const e = registry.get(area as StoreName);
  if (!e) return;
  const snap = e.snapshot() as Record<string, unknown>;
  e.restore({ ...snap, [list]: (snap[list] as Row[]).map((r) => (r.id === id ? change(r) : r)) });
}

/** A record's name for people: its title, name, label, front or text. */
export function titleOf(r: Record<string, unknown>): string {
  for (const k of ['title', 'name', 'label', 'front', 'text', 'food', 'place']) if (typeof r[k] === 'string' && (r[k] as string).trim()) return (r[k] as string).trim().slice(0, 80);
  return 'this';
}
