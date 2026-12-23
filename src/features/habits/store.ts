import { seedId } from '@/lib/id';
import { create, remove, touch } from '@/lib/record';
import { persisted, type Full } from '@/lib/store';
import { addDays, dayKey, minOf, now, weekday, type Day, type Ms } from '@/lib/time';
import { modeDays } from '@/features/today/actions';
import { migrateHabitsSkips, migrateHabitsV1, v1Seed } from './legacy';
import { isOnTime } from './earnData';
import { closeDays, dayState, isDone, isSkipped, refreshSnapshot, snapshotOf, type Hist } from './streak';
import type { BoughtFreeze, Celebration, Habit, HabitIcon, HabitLink, HabitSkip, HabitsData, HabitTick, Mode, Target, TickSource } from './types';

export type { Habit, HabitsData, HabitTick, Mode, Target } from './types';

/** What a new habit needs. The store fills in the rest. */
export type NewHabit = { name: string; short: string; time: number; /** Minutes after midnight. Missing: read it with `endOf`. */ end?: number; /** What can finish it. Missing: guessed from the name, see `linkOf`. */ link?: HabitLink | null; days: boolean[]; pauseIn: Mode[]; /** Kinds of day on which it is optional. */ easyIn?: Mode[]; /** What it means, for Flick. */ about?: string; counts: boolean; icon: HabitIcon };

/** When each sample habit ends: Wake 6:00 to 6:15, Pooja 6:15 to 6:45, Gym 7 to 8, Office 10 to 6 pm, Read 9:30 to 10 pm. */
const SEED_END: Record<string, number> = { wake: 375, pooja: 405, gym: 480, office: 1080, read: 1320 };

/** A fresh install: no habits, no history. */
export const empty = (): Full<HabitsData> => ({ habits: [], archived: [], ticks: [], snapshots: [], skips: [], celebrations: [], boughtFreezes: [], target: 3, settledThrough: '' });

/** The Main and Streak artboards: five habits with history. A new install shows Wake 24, Pooja 41, Gym 12, Office 9, Read 6 and 3 ticked today. */
export function seed(at: Ms): HabitsData {
  const today = dayKey(at);
  const v = v1Seed(today);
  const log = shapeSeedLog(v, today);
  const habits: Habit[] = v.habits.map((h, i) => ({
    id: seedId('habits', h.id), createdAt: at, updatedAt: at, deletedAt: null,
    name: h.name, short: h.short, time: h.time, ...(SEED_END[h.id] === undefined ? null : { end: SEED_END[h.id] }), days: h.days, pauseIn: h.pauseIn, counts: h.counts, icon: h.icon,
    order: i, activeFrom: h.since, flameFrom: h.since, archivedAt: null,
  }));
  const ticks: HabitTick[] = [];
  for (const day of Object.keys(log).sort()) {
    for (const id of log[day]) ticks.push({ id: seedId('habits', `tick-${id}-${day}`), createdAt: at, updatedAt: at, deletedAt: null, habitId: seedId('habits', id), day, source: 'backfill' });
  }
  const data: HabitsData = { ...empty(), habits, ticks, target: 3 };
  const closed = closeDays(data, {}, today, at);
  return closed ? { ...data, ...closed } : data;
}

/**
 * Make the sample history follow the streak rules: 23 lit days before today (three or more
 * habits each day) and a break of three open days right before them, so the day streak reads 24
 * once today is lit and nothing older runs on to it. Habit runs stay as drawn (24, 41, 12, 9, 6).
 */
function shapeSeedLog(v: ReturnType<typeof v1Seed>, today: Day): Record<string, string[]> {
  const log: Record<string, string[]> = Object.fromEntries(Object.entries(v.log).map(([k, ids]) => [k, [...ids]]));
  const planned = (k: Day) => v.habits.filter((h) => h.days[weekday(k)]);
  const has = (k: Day, id: string) => (log[k] ?? []).includes(id);
  const miss: Record<string, Day> = {};
  for (const h of v.habits) {
    for (let k = addDays(today, -1); k >= h.since; k = addDays(k, -1)) {
      if (h.days[weekday(k)] && !has(k, h.id)) { miss[h.id] = k; break; }
    }
  }
  for (let o = 1; o <= 23; o++) {
    const k = addDays(today, -o);
    let n = planned(k).filter((h) => has(k, h.id)).length;
    for (const h of planned(k)) {
      if (n >= 3) break;
      if (!has(k, h.id) && k < (miss[h.id] ?? '9999')) { (log[k] ??= []).push(h.id); n++; }
    }
  }
  // Some weekdays plan too few habits to reach 3 without touching a habit's drawn break (on a
  // Sunday the sample day showed 22 and an unlit today). Those days fill up anyway: the day
  // streak must read 24 on every weekday, even if one habit's own run comes out longer.
  for (let o = 0; o <= 23; o++) {
    const k = addDays(today, -o);
    let n = planned(k).filter((h) => has(k, h.id)).length;
    for (const h of planned(k)) {
      if (n >= 3) break;
      if (!has(k, h.id)) { (log[k] ??= []).push(h.id); n++; }
    }
  }
  for (const k of Object.keys(log)) if (k <= addDays(today, -24)) log[k] = log[k].filter((id) => id === 'wake' || id === 'pooja');
  return log;
}

type HabitsActions = {
  add: (h: NewHabit) => string;
  update: (id: string, p: Partial<NewHabit>) => void;
  /** Move to Archived. History stays. */
  archive: (id: string) => void;
  restore: (id: string) => void;
  /** Delete for good (a tombstone for 30 days). Only from Archived. */
  purge: (id: string) => void;
  /** Move the habit at index `from` to index `to`. Only that habit gets a new `order`. */
  move: (from: number, to: number) => void;
  setTarget: (t: Target) => void;
  /** Set or clear one tick. A tick on a closed day also updates that day's snapshot. */
  tick: (id: string, day: Day, on: boolean, source?: TickSource) => void;
  /** Leave a habit out of today. Does nothing for a past day or a habit already ticked that day. */
  skip: (id: string, day: Day) => void;
  /** Take the skip back. */
  unskip: (id: string, day: Day) => void;
  /** Write snapshots for every closed day. Safe to run any number of times. */
  settle: () => void;
  /** Add one bought freeze, counted from today. The Spark shop calls it after taking the Spark. */
  addBoughtFreeze: (at?: Ms, opts?: { kind?: 'freeze' | 'repair' | 'rest' | 'shard'; for?: Day }) => BoughtFreeze;
  queueCelebration: (scope: string, runStart: Day, n: number) => Celebration;
  markCelebrated: (id: string) => void;
  /** Drop celebrations nobody has seen yet for a scope whose run fell below `n`. */
  dropUnshown: (scope: string, belowOrAt: number) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    habits: HabitsData;
  }
}

const byOrder = (a: Habit, b: Habit) => a.order - b.order;

export const useHabits = persisted('habits', {
  version: 3,
  empty,
  seed,
  // Day-closing bookkeeping written at launch. Not user data, so a fresh phone still counts as empty (D7).
  local: ['settledThrough'],
  migrations: { 2: migrateHabitsV1, 3: migrateHabitsSkips },
  actions: (set, get): HabitsActions => {
    /** Close every finished day before anything is edited, so the edit starts from today. */
    const close = (): void => {
      const s = get();
      const r = closeDays(s as Hist & { settledThrough: Day }, modeDays(), dayKey(), now());
      if (r) set(r);
    };
    const find = (id: string) => get().habits.find((h) => h.id === id);
    return {
      add: (h) => {
        close();
        const s = get();
        const today = dayKey();
        const lit = dayState(s, today, modeDays()) === 'lit';
        const order = s.habits.reduce((m, x) => Math.max(m, x.order), -1) + 1;
        const rec = create<Habit>({ ...h, order, activeFrom: today, flameFrom: lit ? addDays(today, 1) : today, archivedAt: null });
        set({ habits: [...s.habits, rec].sort(byOrder) });
        return rec.id;
      },
      update: (id, p) => {
        close();
        set((s) => ({ habits: s.habits.map((h) => (h.id === id ? touch(h, p) : h)) }));
      },
      archive: (id) => {
        close();
        const h = find(id);
        if (!h) return;
        const at = now();
        set((s) => ({ habits: s.habits.filter((x) => x.id !== id), archived: [...s.archived, { ...touch(h, {}, at), archivedAt: at }] }));
      },
      restore: (id) => {
        const h = get().archived.find((x) => x.id === id && x.deletedAt === null);
        if (!h) return;
        const today = dayKey();
        const order = get().habits.reduce((m, x) => Math.max(m, x.order), -1) + 1;
        set((s) => ({ archived: s.archived.filter((x) => x.id !== id), habits: [...s.habits, { ...touch(h, {}), archivedAt: null, order, flameFrom: h.flameFrom > today ? h.flameFrom : today }].sort(byOrder) }));
      },
      purge: (id) => set((s) => ({ archived: s.archived.map((h) => (h.id === id ? remove(h) : h)) })),
      move: (from, to) => {
        const list = [...get().habits].sort(byOrder);
        const moved = list[from];
        if (!moved || from === to) return;
        const rest = list.filter((_, i) => i !== from);
        const at = Math.max(0, Math.min(rest.length, to));
        const prev = rest[at - 1]?.order;
        const next = rest[at]?.order;
        const order = prev === undefined ? (next ?? 0) - 1 : next === undefined ? prev + 1 : (prev + next) / 2;
        set({ habits: list.map((h) => (h === moved ? touch(h, { order }) : h)).sort(byOrder) });
      },
      setTarget: (target) => {
        close();
        set({ target });
      },
      skip: (id, day) => {
        close();
        const s = get();
        if (day < dayKey() || !find(id) || isDone(s, id, day) || isSkipped(s, id, day)) return;
        set({ skips: [...s.skips, create<HabitSkip>({ habitId: id, day })] });
      },
      unskip: (id, day) => {
        const s = get();
        if (!isSkipped(s, id, day)) return;
        const at = now();
        set({ skips: s.skips.map((k) => (k.habitId === id && k.day === day && k.deletedAt === null ? remove(k, at) : k)) });
      },
      tick: (id, day, on, source = 'tap') => {
        const s = get();
        if (on && isSkipped(s, id, day)) get().unskip(id, day);
        const live = s.ticks.filter((t) => t.habitId === id && t.day === day && t.deletedAt === null);
        if (on === live.length > 0) return;
        const at = now();
        const habit = find(id);
        // The minute and on time are decided now, against the habit's time now, and only for a tick made on its own day.
        const own = day === dayKey(at);
        const min = minOf(at);
        const stamp = own ? { min, onTime: habit !== undefined && isOnTime(min, habit.time) } : null;
        const ticks = on ? [...s.ticks, create<HabitTick>({ habitId: id, day, source, ...stamp }, at)] : s.ticks.map((t) => (live.includes(t) ? remove(t, at) : t));
        const snap = snapshotOf(s, day);
        const snapshots = snap ? s.snapshots.map((x) => (x === snap ? refreshSnapshot({ ...s, ticks }, snap, at) : x)) : s.snapshots;
        set({ ticks, snapshots });
      },
      settle: close,
      addBoughtFreeze: (at = now(), opts) => {
        close();
        const rec = create<BoughtFreeze>({ day: dayKey(at), ...(opts?.kind ? { kind: opts.kind } : null), ...(opts?.for ? { for: opts.for } : null) }, at);
        set((s) => ({ boughtFreezes: [...(s.boughtFreezes ?? []), rec] }));
        return rec;
      },
      queueCelebration: (scope, runStart, n) => {
        const rec = create<Celebration>({ scope, runStart, n, shownAt: null });
        set((s) => ({ celebrations: [...s.celebrations, rec] }));
        return rec;
      },
      markCelebrated: (id) => set((s) => ({ celebrations: s.celebrations.map((c) => (c.id === id && c.shownAt === null ? touch(c, { shownAt: now() }) : c)) })),
      dropUnshown: (scope, at) => set((s) => ({ celebrations: s.celebrations.filter((c) => !(c.scope === scope && c.shownAt === null && c.n > at)) })),
    };
  },
});

export const useHabit = (id: string | undefined) => useHabits((s) => s.habits.find((h) => h.id === id));

export const TARGET_LABEL: Record<string, string> = { '1': '1 habit a day', '3': '3 habits a day', all: 'All habits' };
