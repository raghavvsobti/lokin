/**
 * What Flick can do. Each tool runs here on the phone through the same actions the screens use:
 * the model only asks. Adding and changing happens at once and can be undone. Deleting asks first.
 */
/* eslint-disable no-restricted-imports -- Flick is the one feature whose job is to write in all the others. */
import { deleteAlarm, saveAlarm } from '@/features/alarms/actions';
import { newAlarm } from '@/features/alarms/store';
import { useCalendar } from '@/features/calendar/store';
import { addCardTo } from '@/features/cards/actions';
import { DRINKS, FOODS, GROOMS, MEALS } from '@/features/checkin/logic';
import { useCheckin } from '@/features/checkin/store';
import { FEATURES } from '@/features/discover/catalog';
import { useGoals } from '@/features/goals/store';
import { setMeal } from '@/features/glow/actions';
import { useGlow } from '@/features/glow/store';
import { addSkill } from '@/features/grow/actions';
import { addHabit, archiveHabit, tickHabit } from '@/features/habits/actions';
import { useHabits } from '@/features/habits/store';
import { isDone } from '@/features/habits/streak';
import { useJournal } from '@/features/journal/store';
import { NEEDS as DAY_NEEDS, withNeed } from '@/features/habits/dayPlan';
import { MODES } from '@/features/habits/types';
import { addShop } from '@/features/lists/actions';
import { AISLES, useLists } from '@/features/lists/store';
import { useMedicine } from '@/features/medicine/store';
import { useMemories } from '@/features/memories/store';
import { cityOf, whenCities } from '@/features/places/cities';
import { logCoffee } from '@/features/quick/stores';
import { useReading } from '@/features/reading/store';
import { parseLimit } from '@/features/scrolllock/logic';
import { useScrollLock } from '@/features/scrolllock/store';
import { findPeopleByName, logCall } from '@/features/squad/actions';
import { useSquad } from '@/features/squad/store';
import { useSupplies } from '@/features/supplies/store';
import { addTodo } from '@/features/tasks/actions';
import { setMode } from '@/features/today/actions';
import { useTasks } from '@/features/tasks/store';
import { COLORS, MORE_COLORS, useWardrobe } from '@/features/wardrobe/store';
import { addWater } from '@/features/water/actions';
import { formatTime } from '@/lib/format';
import type { MediaRef } from '@/lib/media';
import { live, remove as tombstone } from '@/lib/record';
import { go, isRoute, LIST_OF } from '@/lib/routes';
import { addDays, dayKey, isDay, now, type Day, type Min } from '@/lib/time';

import { AREAS, checkPatch, look, rowsOf, titleOf, visible, writeRow } from './areas';
import { useAi } from './store';

type Json = Record<string, unknown>;
export type ToolDef = { name: string; description: string; schema: Json };
export type ToolCtx = {
  /** Photos of this message by the names the model was given: P1, P2. */
  photos: Readonly<Record<string, MediaRef>>;
  hide: readonly string[];
  /** Ask the person on screen. True is yes. */
  confirm: (question: string) => Promise<boolean>;
  /** Ask the person to pick one, on screen. Null when they stopped the chat. */
  choose?: (question: string, options: readonly string[]) => Promise<string | null>;
};
/** `out` goes to the model. `did` is the line shown under the answer, only when something changed. */
export type ToolResult = { out: string; did?: string };
type Tool = ToolDef & { /** Stores it may write, for Undo. Hidden with them. */ writes: readonly string[]; run: (i: Json, c: ToolCtx) => ToolResult | Promise<ToolResult> };

/** Said to the model as a plain refusal, so it can fix the call or ask. */
class Refuse extends Error {}

/* ---------- reading the model's input ---------- */

const text = (i: Json, k: string, max = 2000): string => (typeof i[k] === 'string' ? (i[k] as string).trim().slice(0, max) : '');
const need = (i: Json, k: string, max?: number): string => {
  const v = text(i, k, max);
  if (!v) throw new Refuse(`${k} is missing.`);
  return v;
};
const num = (i: Json, k: string): number | undefined => (typeof i[k] === 'number' && Number.isFinite(i[k] as number) ? (i[k] as number) : undefined);
const oneOf = <T extends string>(v: string, list: readonly T[], or: T): T => list.find((x) => x.toLowerCase() === v.toLowerCase()) ?? or;
const listOf = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function day(i: Json, k: string, or?: Day): Day {
  const v = text(i, k);
  if (!v && or) return or;
  if (!isDay(v)) throw new Refuse(`${k} must be a real date like 2026-12-31.`);
  return v;
}
/** `18:30` to minutes. */
function time(i: Json, k: string): Min {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text(i, k));
  const v = m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
  if (!m || Number(m[2]) > 59 || !(v >= 0 && v <= 1439)) throw new Refuse(`${k} must be a 24 hour time like 18:30.`);
  return v;
}
/** Weekday numbers, 1 Monday to 7 Sunday, to seven switches. None means every day. */
function days(i: Json): boolean[] {
  const on = listOf(i.days).filter((d): d is number => typeof d === 'number' && d >= 1 && d <= 7);
  return on.length ? Array.from({ length: 7 }, (_, n) => on.includes(n + 1)) : Array(7).fill(true) as boolean[];
}
const photosOf = (i: Json, c: ToolCtx): MediaRef[] => listOf(i.photos).flatMap((p) => (typeof p === 'string' && c.photos[p] ? [c.photos[p]!] : []));

/* ---------- schema helpers ---------- */

const S = (description: string, more: Json = {}): Json => ({ type: 'string', description, ...more });
const N = (description: string): Json => ({ type: 'number', description });
const E = (values: readonly string[], description = ''): Json => ({ type: 'string', enum: [...values], ...(description ? { description } : {}) });
const L = (items: Json, description: string): Json => ({ type: 'array', items, description });
const DATE = (d: string) => S(`${d} YYYY-MM-DD`);
const TIME = (d: string) => S(`${d} 24 hour HH:MM`);
const WEEKDAYS = L({ type: 'number' }, 'Weekdays, 1 Monday to 7 Sunday. Leave out for every day.');
const PHOTOS = L({ type: 'string' }, 'Photos from this message to attach, by name: P1, P2');
const O = (properties: Json, required: string[] = []): Json => ({ type: 'object', properties, required });

/* ---------- the tools ---------- */

const MOODS = ['Good', 'Okay', 'Low'] as const;
const SLOTS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'] as const;
const PLACES = ['Eating in', 'Eating out', 'Other'] as const;
const RELS = ['Friend', 'Family', 'Relative', 'Work'] as const;
const CATS = ['Jacket', 'Shirt', 'Jeans', 'Shoes', 'Other'] as const;
const SEASONS = ['Winter', 'Summer', 'Monsoon', 'All year'] as const;
const SUPPLY_KINDS = ['Groceries', 'Perfume', 'Deo', 'Pooja', 'Other'] as const;
const REPEATS = ['Never', 'Every day', 'Every week', 'Every month', 'Every year'] as const;
const STYLES = ['Silent', 'Notification', 'Alarm'] as const;
const COLOR_NAMES = [...COLORS, ...MORE_COLORS].map((c) => c.name as string);

function habitBy(name: string) {
  const all = useHabits.getState().habits.filter((h) => h.deletedAt === null && h.archivedAt === null);
  const w = name.toLowerCase();
  const hit = all.filter((h) => h.name.toLowerCase() === w || h.short.toLowerCase() === w || h.id === name);
  const near = hit.length ? hit : all.filter((h) => h.name.toLowerCase().includes(w));
  if (near.length !== 1) throw new Refuse(near.length ? `Several habits match: ${near.map((h) => h.name).join(', ')}.` : `No habit called ${name}. Habits: ${all.map((h) => h.name).join(', ') || 'none yet'}.`);
  return near[0]!;
}
function personBy(name: string) {
  const hit = findPeopleByName(name);
  if (hit.length !== 1) throw new Refuse(hit.length ? `Several people match: ${hit.map((p) => p.name).join(', ')}.` : `Nobody called ${name} in Squad.`);
  return hit[0]!;
}
/** One record by its id, else by its name: the exact one, else the only one that contains the words. */
function byName<T extends { id: string }>(rows: readonly T[], i: Json, nameOf: (r: T) => string, what: string): T {
  const id = text(i, 'id');
  const byId = id ? rows.find((r) => r.id === id) : undefined;
  if (byId) return byId;
  const w = text(i, 'name').toLowerCase();
  if (!w) throw new Refuse(`Say which ${what}: name is missing.`);
  const exact = rows.filter((r) => nameOf(r).toLowerCase() === w);
  const near = exact.length ? exact : rows.filter((r) => nameOf(r).toLowerCase().includes(w));
  if (near.length === 1) return near[0]!;
  throw new Refuse(near.length ? `Several match: ${near.slice(0, 8).map(nameOf).join('; ')}. Ask which one.` : `No ${what} called "${text(i, 'name')}".${rows.length ? ` There are: ${rows.slice(0, 12).map(nameOf).join('; ')}.` : ''}`);
}

/** The record a change or delete names, only in a list that may be edited. */
function target(i: Json, c: ToolCtx) {
  const area = need(i, 'area');
  const list = need(i, 'list');
  const def = visible(c.hide).find((a) => a.key === area);
  if (!def?.edit.includes(list)) throw new Refuse(`${area}.${list} cannot be edited. Editable: ${visible(c.hide).flatMap((a) => a.edit.map((l) => `${a.key}.${l}`)).join(', ')}.`);
  const row = rowsOf(area, list).find((r) => r.id === i.id);
  if (!row) throw new Refuse('No record with that id. Use look to find it.');
  return { area, list, row, def };
}

const TOOLS: readonly Tool[] = [
  {
    name: 'look', writes: [],
    description: 'Read records from one area of the app. Use it before answering about details and before change_record or delete_record, to get ids.',
    schema: O({ area: S('Area key, for example tasks'), find: S('Only records that mention this'), limit: N('Most records per list, default 25') }, ['area']),
    run: (i, c) => ({ out: look(need(i, 'area'), { hide: c.hide, find: text(i, 'find'), limit: num(i, 'limit') }) }),
  },
  {
    name: 'add_task', writes: ['tasks'],
    description: 'Add a to-do, with steps when it is a big one.',
    schema: O({ title: S('What to do'), due: DATE('Due day'), project: S('Group, like Home or Car'), steps: L({ type: 'string' }, 'Small steps'), minutes: N('How long it takes') }, ['title']),
    run: (i) => {
      const title = need(i, 'title', 200);
      const due = text(i, 'due') ? day(i, 'due') : null;
      const id = addTodo({ title, due, project: text(i, 'project', 60), estimateMin: num(i, 'minutes') ?? null, steps: listOf(i.steps).filter((s): s is string => typeof s === 'string') });
      return { out: `Added. id ${id}`, did: `Task: ${title}${due ? `, due ${due}` : ''}` };
    },
  },
  {
    name: 'tick', writes: ['tasks'],
    description: 'Tick a to-do or a reminder done, by its name or id. `done` false unticks it.',
    schema: O({ kind: E(['task', 'reminder']), name: S('Its title, or a clear part of it'), id: S('Its id, when you have it'), done: { type: 'boolean', description: 'Default true.' } }, ['kind']),
    run: (i) => {
      const want = i.done !== false;
      const s_ = useTasks.getState();
      if (text(i, 'kind') === 'reminder') {
        const r = byName(live(s_.reminders), i, (x) => x.title, 'reminder');
        if (s_.toggleReminder(r.id) !== want) s_.toggleReminder(r.id);
        return { out: 'Done.', did: `${want ? 'Ticked' : 'Unticked'}: ${r.title}` };
      }
      const t = byName(live(s_.todos).filter((x) => (x.doneAt === null) === want), i, (x) => x.title, want ? 'open task' : 'finished task');
      s_.toggleTodo(t.id);
      return { out: 'Done.', did: `${want ? 'Finished' : 'Reopened'}: ${t.title}` };
    },
  },
  {
    name: 'add_steps', writes: ['tasks'],
    description: 'Break a to-do into small steps.',
    schema: O({ name: S('The task title, or part of it'), id: S('Its id, when you have it'), steps: L({ type: 'string' }, 'Steps to add, in order') }, ['steps']),
    run: (i) => {
      const t = byName(live(useTasks.getState().todos).filter((x) => x.doneAt === null), i, (x) => x.title, 'open task');
      const steps = listOf(i.steps).filter((x): x is string => typeof x === 'string' && !!x.trim()).slice(0, 20);
      if (!steps.length) throw new Refuse('steps is empty.');
      for (const st of steps) useTasks.getState().addStep(t.id, st.trim().slice(0, 200));
      return { out: 'Added.', did: `${steps.length} steps on ${t.title}` };
    },
  },
  {
    name: 'tick_shopping', writes: ['lists'],
    description: 'Tick things off the shopping list as bought, by name. Send them all in one call.',
    schema: O({ names: L({ type: 'string' }, 'Things bought'), done: { type: 'boolean', description: 'False puts them back. Default true.' } }, ['names']),
    run: (i) => {
      const want = i.done !== false;
      const hit: string[] = [];
      const miss: string[] = [];
      for (const raw of listOf(i.names).slice(0, 60)) {
        if (typeof raw !== 'string' || !raw.trim()) continue;
        const w = raw.trim().toLowerCase();
        const pool = live(useLists.getState().shop).filter((x) => x.done !== want);
        const item = pool.find((x) => x.name.toLowerCase() === w) ?? pool.find((x) => x.name.toLowerCase().includes(w));
        if (!item) { miss.push(raw.trim()); continue; }
        useLists.getState().toggleShop(item.id);
        hit.push(item.name);
      }
      if (!hit.length) throw new Refuse(`None of those are ${want ? 'open on' : 'ticked on'} the list.`);
      return { out: `Ticked ${hit.length}.${miss.length ? ` Not on the list: ${miss.join(', ')}.` : ''}`, did: `${want ? 'Bought' : 'Back on the list'}: ${hit.join(', ')}` };
    },
  },
  {
    name: 'add_reminder', writes: ['tasks'],
    description: 'Remind them at a time. Give style only when they said it themselves: Notification is a quiet ping, Alarm rings like a call. Leave it out and the app asks them.',
    schema: O({ title: S('What to remind'), date: DATE('First day'), time: TIME('When'), repeat: E(REPEATS), style: E(STYLES), note: S('Extra text') }, ['title', 'date', 'time']),
    run: async (i, c) => {
      const title = need(i, 'title', 200);
      const date = day(i, 'date');
      const at = time(i, 'time');
      const told = STYLES.find((x) => x.toLowerCase() === text(i, 'style').toLowerCase());
      if (!told && !c.choose) throw new Refuse('Ask them first: a notification, or an alarm that rings?');
      const style = told ?? (await c.choose!(`“${title}” at ${formatTime(at)}. How should I remind you?`, ['Notification', 'Alarm']));
      if (!style) throw new Refuse('They stopped before choosing.');
      const repeat = oneOf(text(i, 'repeat'), REPEATS, 'Never');
      const id = useTasks.getState().saveReminder({
        title, from: 'Flick', trigger: 'Time', date, time: at, place: '', person: '', repeat, nudge: 'None', style: oneOf(style, STYLES, 'Notification'), snooze: '10 min', list: 'Personal', note: text(i, 'note', 500), source: 'user',
      });
      return { out: `Added. id ${id}`, did: `${style === 'Alarm' ? 'Alarm reminder' : 'Reminder'}: ${title}, ${date} ${formatTime(at)}${repeat === 'Never' ? '' : `, ${repeat.toLowerCase()}`}` };
    },
  },
  {
    name: 'add_alarm', writes: ['alarms'],
    description: 'Set a real alarm that rings full screen. `line` is a motivating line for the ring screen, written for what the alarm is for.',
    schema: O({ label: S('What it is for'), time: TIME('Ring time'), days: WEEKDAYS, snooze: E(['Off', '5 min, 3 times', '10 min, 3 times', '5 min, 5 times']), line: S('Short line shown on the ring screen') }, ['label', 'time']),
    run: async (i) => {
      const label = need(i, 'label', 80);
      const timeMin = time(i, 'time');
      const m = /^(\d+) min, (\d+) times$/.exec(text(i, 'snooze'));
      const id = await saveAlarm(newAlarm({ label, timeMin, days: days(i), style: 'Alarm', line: text(i, 'line', 200), snooze: m ? { gapMin: Number(m[1]) as 5 | 10, times: Number(m[2]) as 3 | 5 } : { gapMin: 5, times: text(i, 'snooze') === 'Off' ? 0 : 3 } }));
      return { out: `Set. id ${id}`, did: `Alarm: ${label}, ${formatTime(timeMin)}` };
    },
  },
  {
    name: 'add_habit', writes: ['habits'],
    description: 'Add a habit to the grind.',
    schema: O({ name: S('Habit'), time: TIME('Start time'), days: WEEKDAYS, means: S('What it is, when the name alone does not say') }, ['name', 'time']),
    run: (i) => {
      const name = need(i, 'name', 80);
      const at = time(i, 'time');
      if (useHabits.getState().habits.some((h) => h.deletedAt === null && h.archivedAt === null && h.name.toLowerCase() === name.toLowerCase())) throw new Refuse(`${name} is already a habit.`);
      const id = addHabit({ name, time: at, days: days(i), ...(text(i, 'means') ? { about: text(i, 'means', 300) } : {}) });
      return { out: `Added. id ${id}`, did: `Habit: ${name}, ${formatTime(at)}` };
    },
  },
  {
    name: 'tick_habit', writes: ['habits'],
    description: 'Tick or untick a habit for today or a past day.',
    schema: O({ habit: S('Habit name'), day: DATE('Leave out for today.'), done: { type: 'boolean', description: 'False to untick. Default true.' } }, ['habit']),
    run: (i) => {
      const h = habitBy(need(i, 'habit'));
      const d = day(i, 'day', dayKey());
      if (d > dayKey()) throw new Refuse('That day has not come yet.');
      const want = i.done !== false;
      const was = useHabits.getState().ticks.some((t) => t.deletedAt === null && t.habitId === h.id && t.day === d);
      if (was === want) return { out: `${h.name} was already ${want ? 'ticked' : 'open'}.` };
      tickHabit(h.id, d, false);
      return { out: 'Done.', did: `${want ? 'Ticked' : 'Unticked'}: ${h.name}${d === dayKey() ? '' : `, ${d}`}` };
    },
  },
  {
    name: 'plan_habit', writes: ['habits'],
    description: 'Say what a kind of day asks of a habit, or save what the habit means. Must: a miss counts. Optional: fine to leave open, the streak holds. Off: not planned on those days.',
    schema: O({ habit: S('Habit name'), day_kinds: L({ type: 'string', enum: [...MODES] }, 'Kinds of day this is about'), need: E(DAY_NEEDS), means: S('What it is, in their words') }, ['habit']),
    run: (i) => {
      const h = habitBy(need(i, 'habit'));
      const kinds = MODES.filter((m) => listOf(i.day_kinds).some((x) => typeof x === 'string' && x.toLowerCase() === m.toLowerCase()));
      const want = DAY_NEEDS.find((x) => x.toLowerCase() === text(i, 'need').toLowerCase());
      const about = text(i, 'means', 300);
      if (!about && !(want && kinds.length)) throw new Refuse('Give need with day_kinds, or means.');
      if (want === 'Off' && kinds.includes('Normal')) throw new Refuse('A normal day has no Off. Use Optional, or change its weekdays.');
      const plan = want ? kinds.reduce((p, m) => withNeed(p, m, want), { pauseIn: h.pauseIn, easyIn: h.easyIn ?? [] }) : {};
      useHabits.getState().update(h.id, { ...plan, ...(about ? { about } : {}) });
      return { out: 'Saved.', did: [want && kinds.length ? `${h.name}: ${want.toLowerCase()} on ${kinds.map((k) => k.toLowerCase()).join(', ')} days` : '', about ? `${h.name} means: ${about}` : ''].filter(Boolean).join('. ') };
    },
  },
  {
    name: 'skip_habit', writes: ['habits'],
    description: 'Leave a habit out of today only. It is not a miss and the streak holds. `undo` true puts it back.',
    schema: O({ habit: S('Habit name'), undo: { type: 'boolean' } }, ['habit']),
    run: (i) => {
      const h = habitBy(need(i, 'habit'));
      const today = dayKey();
      const s = useHabits.getState();
      if (i.undo === true) s.unskip(h.id, today);
      else if (isDone(s, h.id, today)) throw new Refuse(`${h.name} is already ticked today.`);
      else s.skip(h.id, today);
      return { out: 'Done.', did: `${i.undo === true ? 'Back on today' : 'Skipped today'}: ${h.name}` };
    },
  },
  {
    name: 'log_water', writes: ['water'],
    description: 'Log water they drank. A glass is about 250 ml.',
    schema: O({ ml: N('Amount in ml, 1 to 3000') }, ['ml']),
    run: (i) => {
      const ml = Math.round(num(i, 'ml') ?? 0);
      if (ml < 1 || ml > 3000) throw new Refuse('ml must be 1 to 3000.');
      addWater(ml, 'app', { silent: true });
      return { out: 'Logged.', did: `Water: ${ml} ml` };
    },
  },
  {
    name: 'log_meal', writes: ['glow'],
    description: 'Write down a meal for today. It replaces what that slot had.',
    schema: O({ slot: E(SLOTS), food: S('What they ate'), place: E(PLACES) }, ['slot', 'food']),
    run: (i) => {
      const slot = oneOf(text(i, 'slot'), SLOTS, 'Snacks');
      const food = need(i, 'food', 200);
      const place = text(i, 'place');
      setMeal(slot, { food, ...(place ? { place: oneOf(place, PLACES, 'Other') } : {}) });
      return { out: 'Saved.', did: `${slot}: ${food}` };
    },
  },
  {
    name: 'log_sleep', writes: ['glow'],
    description: 'Write down how long they slept. The day is the morning they woke up.',
    schema: O({ minutes: N('Minutes slept'), day: DATE('Leave out for today.'), feel: E(['Rough', 'Okay', 'Great']) }, ['minutes']),
    run: (i) => {
      const min = Math.round(num(i, 'minutes') ?? 0);
      if (min < 1 || min > 1440) throw new Refuse('minutes must be 1 to 1440.');
      const feel = text(i, 'feel');
      useGlow.getState().logSleep(day(i, 'day', dayKey()), min, feel ? oneOf(feel, ['Rough', 'Okay', 'Great'] as const, 'Okay') : undefined);
      return { out: 'Saved.', did: `Sleep: ${Math.floor(min / 60)} h ${min % 60} min` };
    },
  },
  {
    name: 'write_journal', writes: ['journal'],
    description: 'Save a mood, or add text to the page of a day. Text is added after what is there, never over it.',
    schema: O({ mood: E(MOODS), text: S('In their own voice'), day: DATE('Leave out for today.') }),
    run: (i) => {
      const d = day(i, 'day', dayKey());
      const add = text(i, 'text', 8000);
      const mood = text(i, 'mood') ? oneOf(text(i, 'mood'), MOODS, 'Okay') : undefined;
      if (!add && !mood) throw new Refuse('Give a mood or some text.');
      const have = live(useJournal.getState().entries).find((e) => e.day === d)?.text ?? '';
      useJournal.getState().saveDay(d, { ...(mood ? { mood } : {}), ...(add ? { text: have ? `${have}\n\n${add}` : add } : {}) });
      return { out: 'Saved.', did: mood && !add ? `Mood: ${mood}` : 'Journal page' };
    },
  },
  {
    name: 'add_shopping', writes: ['lists'],
    description: 'Add things to the shopping list. Send them all in one call.',
    schema: O({ items: L(O({ name: S('Thing'), qty: N('How many'), aisle: E(AISLES), note: S('Brand or size') }, ['name']), 'Things to buy') }, ['items']),
    run: (i) => {
      const names: string[] = [];
      for (const x of listOf(i.items).slice(0, 60) as Json[]) {
        const name = typeof x === 'string' ? x : text(x ?? {}, 'name', 120);
        if (!name) continue;
        addShop({ name, aisle: oneOf(text(x, 'aisle'), AISLES, 'Other'), qty: Math.max(1, Math.round(num(x, 'qty') ?? 1)), note: text(x, 'note', 200) });
        names.push(name);
      }
      if (!names.length) throw new Refuse('items is empty.');
      return { out: `Added ${names.length}.`, did: `Shopping: ${names.join(', ')}` };
    },
  },
  {
    name: 'add_wish', writes: ['lists'],
    description: 'Add something to the wishlist.',
    schema: O({ name: S('What they want'), priority: E(['High', 'Medium', 'Low']), note: S('Why, price, size'), photos: PHOTOS }, ['name']),
    run: (i, c) => {
      const name = need(i, 'name', 120);
      const id = useLists.getState().addWish({ name, link: '', priority: oneOf(text(i, 'priority'), ['High', 'Medium', 'Low'] as const, 'Medium'), note: text(i, 'note', 500), photo: photosOf(i, c)[0] ?? null });
      return { out: `Added. id ${id}`, did: `Wishlist: ${name}` };
    },
  },
  {
    name: 'add_event', writes: ['calendar'],
    description: 'Put something in the calendar.',
    schema: O({ title: S('Event'), date: DATE('Day'), time: TIME('Leave out for all day.'), kind: E(['Plan', 'Flight', 'Day off']), repeat: E(REPEATS), remind: E(['None', 'At the time', '1 hour before', 'Evening before', 'Morning of']), note: S('Place or details') }, ['title', 'date']),
    run: (i) => {
      const title = need(i, 'title', 200);
      const date = day(i, 'date');
      const at = text(i, 'time') ? time(i, 'time') : null;
      const id = useCalendar.getState().addEvent({
        kind: oneOf(text(i, 'kind'), ['Plan', 'Flight', 'Day off'] as const, 'Plan'), title, date, time: at, repeat: oneOf(text(i, 'repeat'), REPEATS, 'Never'),
        remind: oneOf(text(i, 'remind'), ['None', 'At the time', '1 hour before', 'Evening before', 'Morning of'] as const, at === null ? 'Morning of' : '1 hour before'), ...(text(i, 'note') ? { note: text(i, 'note', 500) } : {}),
      });
      return { out: `Added. id ${id}`, did: `Calendar: ${title}, ${date}${at === null ? '' : ` ${formatTime(at)}`}` };
    },
  },
  {
    name: 'add_person', writes: ['squad'],
    description: 'Add someone to Squad.',
    schema: O({ name: S('Full name'), relation: E(RELS), birthday: S('MM-DD or YYYY-MM-DD'), city: S('Where they live'), every_days: N('Keep in touch every this many days'), note: S('One line about them'), photos: PHOTOS }, ['name']),
    run: (i, c) => {
      const name = need(i, 'name', 80);
      if (live(useSquad.getState().people).some((p) => p.name.toLowerCase() === name.toLowerCase())) throw new Refuse(`${name} is already in Squad.`);
      const b = /^(?:(\d{4})-)?(\d{2})-(\d{2})$/.exec(text(i, 'birthday'));
      const city = text(i, 'city', 80);
      const tz = city ? cityOf(city)?.tz : undefined;
      const every = num(i, 'every_days');
      const id = useSquad.getState().addPerson({
        name, rel: oneOf(text(i, 'relation'), RELS, 'Friend'), everyDays: every && every >= 1 ? Math.round(every) : null,
        ...(b && isDay(`${b[1] ?? '2024'}-${b[2]}-${b[3]}`) ? { birthday: { d: Number(b[3]), m: Number(b[2]) - 1, ...(b[1] ? { y: Number(b[1]) } : {}) } } : {}),
        ...(city ? { city } : {}), ...(tz ? { tz } : {}), ...(text(i, 'note') ? { note: text(i, 'note', 300) } : {}), ...(photosOf(i, c)[0] ? { photo: photosOf(i, c)[0] } : {}),
      });
      // On the web the city list may still be on its way: add the zone when it lands. Only ever adds one.
      if (city && !tz) void whenCities().then(() => { const z = cityOf(city)?.tz; if (z && !useSquad.getState().people.find((p) => p.id === id)?.tz) useSquad.getState().updatePerson(id, { tz: z }); }).catch(() => undefined);
      return { out: `Added. id ${id}`, did: `Squad: ${name}` };
    },
  },
  {
    name: 'log_talk', writes: ['squad'],
    description: 'Log that they talked to or met someone today.',
    schema: O({ person: S('Name in Squad') }, ['person']),
    run: (i) => {
      const p = personBy(need(i, 'person'));
      logCall(p.id);
      return { out: 'Logged.', did: `Talked to ${p.name}` };
    },
  },
  {
    name: 'add_goal', writes: ['goals'],
    description: 'Add a goal with a number to reach.',
    schema: O({ name: S('Goal'), target: N('Number to reach'), unit: S('km, books, days'), area: E(['Body', 'Soul', 'Me']), due: DATE('Deadline'), next_step: S('First small step') }, ['name', 'target']),
    run: (i) => {
      const name = need(i, 'name', 120);
      const target_ = num(i, 'target') ?? 0;
      if (target_ <= 0) throw new Refuse('target must be above 0.');
      const g = useGoals.getState().addGoal({ name, area: oneOf(text(i, 'area'), ['Body', 'Soul', 'Me'] as const, 'Me'), unit: text(i, 'unit', 20), target: target_, progress: { mode: 'manual' }, dueDay: text(i, 'due') ? day(i, 'due') : null, nextStep: text(i, 'next_step', 200), nudge: null });
      return { out: `Added. id ${g.id}`, did: `Goal: ${name}` };
    },
  },
  {
    name: 'log_goal', writes: ['goals'],
    description: 'Add progress to a goal.',
    schema: O({ id: S('Goal id from look'), amount: N('How much to add') }, ['id', 'amount']),
    run: (i) => {
      const g = live(useGoals.getState().goals).find((x) => x.id === i.id);
      const amount = num(i, 'amount');
      if (!g || !amount) throw new Refuse(g ? 'amount is missing.' : 'No goal with that id.');
      if (g.progress.mode !== 'manual') throw new Refuse('This goal counts by itself.');
      useGoals.getState().log(g.id, amount);
      return { out: 'Logged.', did: `${g.name}: +${amount}${g.unit ? ` ${g.unit}` : ''}` };
    },
  },
  {
    name: 'add_memory', writes: ['memories'],
    description: 'Keep a moment, with photos when they sent some.',
    schema: O({ text: S('What happened, in their voice'), day: DATE('Leave out for today.'), photos: PHOTOS }, ['text']),
    run: (i, c) => {
      const id = useMemories.getState().add({ text: need(i, 'text', 4000), day: day(i, 'day', dayKey()), media: photosOf(i, c) });
      if (!id) throw new Refuse('It could not be saved.');
      return { out: `Saved. id ${id}`, did: 'Memory saved' };
    },
  },
  {
    name: 'add_clothes', writes: ['wardrobe'],
    description: 'Add a piece of clothing to the wardrobe. Read the colour and type from the photo.',
    schema: O({ name: S('Like: Navy linen shirt'), type: E(CATS), color: E(COLOR_NAMES), season: E(SEASONS), brand: S('Brand'), size: S('Size'), photos: PHOTOS }, ['name', 'type', 'color']),
    run: (i, c) => {
      const name = need(i, 'name', 120);
      const color = [...COLORS, ...MORE_COLORS].find((x) => x.name === text(i, 'color').toLowerCase());
      const id = useWardrobe.getState().add({ name, cat: oneOf(text(i, 'type'), CATS, 'Other'), color: color?.hex ?? '#8a8a90', season: oneOf(text(i, 'season'), SEASONS, 'All year'), brand: text(i, 'brand', 60), size: text(i, 'size', 20), count: 1, photos: photosOf(i, c) });
      return { out: `Added. id ${id}`, did: `Wardrobe: ${name}` };
    },
  },
  {
    name: 'add_supply', writes: ['supplies'],
    description: 'Track something at home that runs out.',
    schema: O({ name: S('Thing'), kind: E(SUPPLY_KINDS), lasts_days: N('How long one lasts') }, ['name']),
    run: (i) => {
      const name = need(i, 'name', 120);
      const lasts = num(i, 'lasts_days');
      const id = useSupplies.getState().add({ name, kind: oneOf(text(i, 'kind'), SUPPLY_KINDS, 'Groceries'), ...(lasts && lasts >= 1 ? { lastsDays: Math.round(lasts), lastsManual: true } : {}) });
      return { out: `Added. id ${id}`, did: `Supplies: ${name}` };
    },
  },
  {
    name: 'add_flash_cards', writes: ['cards'],
    description: 'Make flash cards on anything: a topic, notes in a photo, a language. Short fronts, short backs.',
    schema: O({ deck: S('Deck name'), cards: L(O({ front: S('Question'), back: S('Answer') }, ['front', 'back']), 'Up to 40 cards') }, ['deck', 'cards']),
    run: (i) => {
      const deck = need(i, 'deck', 60);
      let n = 0;
      for (const x of listOf(i.cards).slice(0, 40) as Json[]) {
        const front = text(x ?? {}, 'front', 400);
        const back = text(x ?? {}, 'back', 600);
        // Ten new ones a day, so a big deck does not land on one morning.
        if (front && back && addCardTo(deck, front, back, addDays(dayKey(), Math.floor(n / 10)))) n += 1;
      }
      if (!n) throw new Refuse('No card had a front and a back.');
      return { out: `Added ${n} cards.`, did: `${n} flash cards: ${deck}` };
    },
  },
  {
    name: 'add_book', writes: ['reading'],
    description: 'Add a book to read.',
    schema: O({ title: S('Title and author'), pages: N('Page count'), finish_by: DATE('Finish by') }, ['title', 'pages']),
    run: (i) => {
      const title = need(i, 'title', 200);
      const pages = Math.round(num(i, 'pages') ?? 0);
      if (pages < 1) throw new Refuse('pages must be above 0.');
      const b = useReading.getState().addBook({ title, pages, finishByDay: text(i, 'finish_by') ? day(i, 'finish_by') : null, nudgeMin: null });
      return { out: `Added. id ${b.id}`, did: `Book: ${title}` };
    },
  },
  {
    name: 'add_skill', writes: ['grow'],
    description: 'Track hours on a skill they are learning.',
    schema: O({ name: S('Skill'), hours: N('Hours to reach'), per_week: N('Sessions a week, 1 to 7') }, ['name']),
    run: (i) => {
      const name = need(i, 'name', 80);
      addSkill({ name, targetHours: Math.max(1, Math.round(num(i, 'hours') ?? 20)), perWeek: Math.min(7, Math.max(1, Math.round(num(i, 'per_week') ?? 3))), nudge: null });
      return { out: 'Added.', did: `Skill: ${name}` };
    },
  },
  {
    name: 'log_medicine', writes: ['medicine'],
    description: 'Log that they took a dose of one of their medicines just now. Only when they say they took it.',
    schema: O({ medicine: S('Its name in the app') }, ['medicine']),
    run: (i) => {
      const m = byName(live(useMedicine.getState().meds), { name: text(i, 'medicine') }, (x) => x.name, 'medicine');
      if (!useMedicine.getState().logDose(m.id)) throw new Refuse('It could not be logged.');
      return { out: 'Logged.', did: `Took: ${m.name}` };
    },
  },
  {
    name: 'log_checkin', writes: ['checkin'],
    description: 'Write down an answer to today\'s daily check-in, from what they told you. Any mix of: a meal, drinks last night, grooming, medicine taken.',
    schema: O({
      meal: E(MEALS), what: S('What they ate, in their words.'), food: E(FOODS), skipped: { type: 'boolean', description: 'They skipped this meal.' },
      drinks: E(DRINKS), groom: { type: 'array', items: E(GROOMS), description: 'What got done today. An empty list means neither.' },
      meds: { type: 'boolean', description: 'True only when they say they took today\'s medicine.' },
    }),
    run: (i) => {
      const today = dayKey(now());
      const c = useCheckin.getState();
      const did: string[] = [];
      const meal = MEALS.find((m) => m === text(i, 'meal').toLowerCase());
      if (meal) {
        const skipped = i.skipped === true;
        const what = text(i, 'what', 200);
        if (!skipped && !what) throw new Refuse('what is missing: say what they ate, or set skipped.');
        const food = FOODS.find((f) => f.toLowerCase() === text(i, 'food').toLowerCase()) ?? null;
        c.answerMeal(today, meal, { what: skipped ? '' : what, food: skipped ? null : food, skipped });
        did.push(skipped ? `${meal} skipped` : `${meal}: ${what}`);
      }
      const drinks = DRINKS.find((d) => d.toLowerCase() === text(i, 'drinks').toLowerCase());
      if (drinks) { c.answerDrinks(today, drinks); did.push(`drinks last night: ${drinks.toLowerCase()}`); }
      if (Array.isArray(i.groom)) {
        const g = GROOMS.filter((x) => listOf(i.groom).some((v) => typeof v === 'string' && v.toLowerCase() === x.toLowerCase()));
        c.answerGroom(today, g);
        did.push(g.length ? g.join(' and ').toLowerCase() : 'no haircut or trim');
      }
      if (i.meds === true) { c.answerMeds(today, true); did.push('medicine taken'); }
      if (!did.length) throw new Refuse('Nothing to write. Give a meal, drinks, groom or meds.');
      return { out: 'Written down.', did: `Check-in: ${did.join(', ')}` };
    },
  },
  {
    name: 'log_coffee', writes: ['sips'],
    description: 'Log one coffee they drank just now.',
    schema: O({}),
    run: () => {
      logCoffee();
      return { out: 'Logged.', did: 'Coffee logged' };
    },
  },
  {
    name: 'set_mode', writes: ['today'],
    description: 'Set the day mode. Sick, Travel, Fasting and Holiday pause the habits that allow it, so streaks hold. Normal ends it.',
    schema: O({ mode: E(MODES), until: DATE('Last day of the mode. Leave out for tonight.') }, ['mode']),
    run: (i) => {
      const mode = MODES.find((m) => m.toLowerCase() === text(i, 'mode').toLowerCase());
      if (!mode) throw new Refuse(`mode must be one of: ${MODES.join(', ')}.`);
      const until = text(i, 'until') ? day(i, 'until') : null;
      if (until && until < dayKey()) throw new Refuse('until is in the past.');
      setMode(mode, until ? { until } : { end: 'Tonight' });
      return { out: 'Set.', did: mode === 'Normal' ? 'Back to a normal day' : `${mode} mode${until ? ` until ${until}` : ' for today'}` };
    },
  },
  {
    name: 'read_pages', writes: ['reading'],
    description: 'Set the page they are on in a book.',
    schema: O({ book: S('Title, or part of it'), page: N('The page they reached') }, ['book', 'page']),
    run: (i) => {
      const b = byName(live(useReading.getState().books), { name: text(i, 'book') }, (x) => x.title, 'book');
      const page = Math.round(num(i, 'page') ?? -1);
      if (page < 0 || page > b.pages) throw new Refuse(`page must be 0 to ${b.pages}.`);
      useReading.getState().setPage(b.id, page);
      return { out: 'Saved.', did: `${b.title}: page ${page}` };
    },
  },
  {
    name: 'set_scroll_limit', writes: ['scrolllock'],
    description: 'Lower or raise the daily limit on Reels and Shorts.',
    schema: O({ limit: N('Videos a day, 1 to 500') }, ['limit']),
    run: (i) => {
      const n = parseLimit(String(Math.round(num(i, 'limit') ?? 0)));
      if (n === null) throw new Refuse('limit must be 1 to 500.');
      const was = useScrollLock.getState().limit;
      useScrollLock.getState().setLimit(n);
      return { out: 'Set.', did: `Reels limit: ${was} to ${n}` };
    },
  },
  {
    name: 'change_record', writes: AREAS.filter((a) => a.edit.length).map((a) => a.key),
    description: 'Change fields of one record. Look first, then send the id and only the fields to change, with the names and types look showed. Use null to empty a field.',
    schema: O({ area: S('Area key'), list: S('List name inside it'), id: S('Record id'), fields: { type: 'object', description: 'Field names and new values' } }, ['area', 'list', 'id', 'fields']),
    run: (i, c) => {
      const { area, list, row } = target(i, c);
      const fields = typeof i.fields === 'object' && i.fields !== null && !Array.isArray(i.fields) ? (i.fields as Json) : {};
      const r = checkPatch(area, list, row, fields);
      if (!r.ok) throw new Refuse(r.why);
      writeRow(area, list, row.id, (x) => ({ ...x, ...r.patch, updatedAt: now() }));
      return { out: 'Changed.', did: `Changed ${titleOf(row)}: ${Object.keys(r.patch).join(', ')}` };
    },
  },
  {
    name: 'delete_record', writes: AREAS.filter((a) => a.edit.length).map((a) => a.key),
    description: 'Delete one record. The person is asked on screen first. A habit is archived, its history stays.',
    schema: O({ area: S('Area key'), list: S('List name inside it'), id: S('Record id') }, ['area', 'list', 'id']),
    run: async (i, c) => {
      const { area, list, row, def } = target(i, c);
      const name = titleOf(row);
      if (!(await c.confirm(`${area === 'habits' ? 'Archive' : 'Delete'} “${name}” from ${def.name}?`))) return { out: 'They said no. Leave it.' };
      if (area === 'habits') archiveHabit(row.id);
      else if (area === 'tasks' && list === 'todos') useTasks.getState().removeTodo(row.id);
      else if (area === 'tasks') useTasks.getState().removeReminder(row.id);
      else if (area === 'squad') useSquad.getState().deletePerson(row.id);
      else if (area === 'alarms') await deleteAlarm(row.id);
      else writeRow(area, list, row.id, (x) => tombstone(x as never) as never);
      return { out: 'Deleted.', did: `${area === 'habits' ? 'Archived' : 'Deleted'}: ${name}` };
    },
  },
  {
    name: 'remember', writes: [],
    description: 'Keep a lasting fact about them for every later chat.',
    schema: O({ fact: S('One short sentence') }, ['fact']),
    run: (i) => {
      const fact = need(i, 'fact', 300);
      return useAi.getState().remember(fact) ? { out: 'Kept.', did: `Remembered: ${fact}` } : { out: 'Already known.' };
    },
  },
  {
    name: 'open_screen', writes: [],
    description: `Open a screen for them. Screens: ${FEATURES.filter((f) => !f.quiet).map((f) => `${f.id} (${f.name})`).join(', ')}, Main (Today), Settings.`,
    schema: O({ screen: S('Screen id from the list') }, ['screen']),
    run: (i) => {
      const s = need(i, 'screen');
      if (!isRoute(s) || s in LIST_OF || (s !== 'Main' && s !== 'Settings' && !FEATURES.some((f) => f.id === s && !f.quiet))) throw new Refuse('No such screen.');
      go(s);
      return { out: 'Opened.' };
    },
  },
];

/** The tools offered now. A tool that writes to one area leaves with that area. */
export function toolsFor(hide: readonly string[]): ToolDef[] {
  return TOOLS.filter((t) => t.writes.length !== 1 || !hide.includes(t.writes[0]!)).map(({ name, description, schema }) => ({ name, description, schema }));
}

/** The stores one call may write, so the turn can take a copy of them first. */
export function writesOf(name: string, input: Json): readonly string[] {
  const t = TOOLS.find((x) => x.name === name);
  if (!t) return [];
  return t.writes.length > 1 ? (typeof input.area === 'string' && t.writes.includes(input.area) ? (input.area === 'habits' ? ['habits', 'alarms'] : [input.area]) : []) : t.writes;
}

/** Run one call. Never throws: a refusal or a crash becomes a line the model can act on. */
export async function runTool(name: string, input: Json, c: ToolCtx): Promise<ToolResult> {
  const t = TOOLS.find((x) => x.name === name);
  if (!t || !toolsFor(c.hide).some((x) => x.name === name)) return { out: `There is no tool ${name}.` };
  try {
    return await t.run(input, c);
  } catch (e) {
    return { out: e instanceof Refuse ? `Not done: ${e.message}` : 'Not done: the app could not save it.' };
  }
}
