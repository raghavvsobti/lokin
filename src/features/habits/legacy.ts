/**
 * The habits store as apk-141bb7b saved it (version 1), its first run sample, and the step that
 * turns it into the tick record shape (version 2). Frozen: never import this from a screen.
 */
import { deepEqual, isPlain, type Raw } from '@/lib/deep';
import type { MigrateCtx } from '@/lib/store';
import { addDays, dayKey, weekday, type Day, type Ms } from '@/lib/time';
import type { Habit, HabitIcon, HabitsData, HabitTick, Mode, Target } from './types';

export type V1Habit = {
  id: string; name: string; short: string; time: number; days: boolean[]; pauseIn: Mode[]; counts: boolean; icon: HabitIcon; best: number; since: string;
};
export type V1Data = {
  habits: V1Habit[]; log: Record<string, string[]>; frozen: string[]; freezes: number; target: Target; mainBest: number; settled: string; litRun: number;
};

const EVERY = [true, true, true, true, true, true, true];
const MON_SAT = [true, true, true, true, true, true, false];
const MON_FRI = [true, true, true, true, true, false, false];

type SeedSpec = Omit<V1Habit, 'since'> & { streak: number };
const SPECS: SeedSpec[] = [
  { id: 'wake', name: 'Wake up', short: 'Wake', time: 360, days: EVERY, pauseIn: ['Sick'], counts: true, icon: 'Sun', best: 30, streak: 24 },
  { id: 'pooja', name: 'Paath pooja', short: 'Pooja', time: 375, days: EVERY, pauseIn: ['Sick'], counts: true, icon: 'Lotus', best: 41, streak: 41 },
  { id: 'gym', name: 'Gym', short: 'Gym', time: 420, days: MON_SAT, pauseIn: ['Sick', 'Travel'], counts: true, icon: 'Dumbbell', best: 41, streak: 12 },
  { id: 'office', name: 'Office', short: 'Office', time: 600, days: MON_FRI, pauseIn: ['Sick', 'Travel', 'Holiday'], counts: true, icon: 'Briefcase', best: 22, streak: 9 },
  { id: 'read', name: 'Read', short: 'Read', time: 1290, days: EVERY, pauseIn: ['Sick'], counts: true, icon: 'Book', best: 19, streak: 6 },
];

/** How many days back the sample habits start. */
export const SEED_SPAN = 90;

/** The v1 sample for an install on `today`: Wake 24, Pooja 41, Gym 12, Office 9, Read 6, three ticked today. */
export function v1Seed(today: Day): { habits: V1Habit[]; log: Record<string, string[]> } {
  const since = addDays(today, -SEED_SPAN);
  const habits: V1Habit[] = SPECS.map(({ streak: _s, ...h }) => ({ ...h, since }));
  const log: Record<string, string[]> = {};
  const mark = (id: string, k: string) => { (log[k] ??= []).push(id); };
  let wakeMiss = '';
  for (const s of SPECS) {
    let count = 0;
    let missed = false;
    let older = 0;
    for (let k = addDays(today, -1); k >= since; k = addDays(k, -1)) {
      if (!s.days[weekday(k)]) continue;
      if (count < s.streak) { mark(s.id, k); count++; continue; }
      if (!missed) { missed = true; if (s.id === 'wake') wakeMiss = k; continue; }
      if (++older % 11 !== 0) mark(s.id, k);
    }
  }
  const breakDay = addDays(today, -24);
  log[breakDay] = (log[breakDay] ?? []).filter((id) => id === 'pooja' || id === 'wake');
  if (wakeMiss) log[wakeMiss] = (log[wakeMiss] ?? []).filter((id) => id === 'pooja');
  for (const id of ['wake', 'pooja', 'gym']) {
    const h = habits.find((x) => x.id === id)!;
    if (h.days[weekday(today)]) mark(id, today);
  }
  return { habits, log };
}

const SEED_FIELDS = ['name', 'short', 'time', 'days', 'pauseIn', 'counts', 'icon'] as const;

const tickDays = (log: Record<string, string[]>, id: string): string[] => Object.keys(log).filter((k) => (log[k] ?? []).includes(id)).sort();

/** The seed habits the user never changed, with their ticks: same fields, same ticked days as a fresh install. */
function untouchedSeed(old: V1Data): Set<string> {
  const wake = old.habits.find((h) => h.id === 'wake');
  const out = new Set<string>();
  if (!wake || !/^\d{4}-\d{2}-\d{2}$/.test(wake.since)) return out;
  const install = addDays(wake.since, SEED_SPAN);
  const seed = v1Seed(install);
  for (const s of seed.habits) {
    const mine = old.habits.find((h) => h.id === s.id);
    if (!mine) continue;
    const sameFields = SEED_FIELDS.every((f) => deepEqual(mine[f], s[f]));
    // After install day only new ticks can differ, so compare the seeded span.
    const seeded = tickDays(seed.log, s.id);
    const lastSeeded = seeded[seeded.length - 1] ?? install;
    const mineDays = tickDays(old.log, s.id).filter((k) => k <= lastSeeded);
    if (sameFields && deepEqual(mineDays, seeded) && !tickDays(old.log, s.id).some((k) => k > lastSeeded)) out.add(s.id);
  }
  return out;
}

const asV1 = (old: Raw): V1Data => ({
  habits: Array.isArray(old.habits) ? (old.habits as V1Habit[]) : [],
  log: isPlain(old.log) ? (old.log as Record<string, string[]>) : {},
  frozen: Array.isArray(old.frozen) ? (old.frozen as string[]) : [],
  freezes: Number(old.freezes) || 0,
  target: old.target === 1 || old.target === 3 || old.target === 'all' ? old.target : 3,
  mainBest: Number(old.mainBest) || 0,
  settled: typeof old.settled === 'string' ? old.settled : '',
  litRun: Number(old.litRun) || 0,
});

/**
 * Sample habits whose row the central legacy step removed (it was unchanged) but that the user kept
 * ticking after install day. Their ticks are the user's, so the habit comes back: active when it
 * was ticked in the last week of the log, archived (restorable, history kept) when not, because the
 * user may have deleted it in v1. Install day is the first logged day plus the sample span.
 */
function usedSampleHabits(v1: V1Data): { active: V1Habit[]; old: V1Habit[] } {
  const out = { active: [] as V1Habit[], old: [] as V1Habit[] };
  const days = Object.keys(v1.log).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
  if (!days.length) return out;
  const first = days[0];
  const last = days[days.length - 1];
  const install = addDays(first, SEED_SPAN);
  for (const s of SPECS) {
    if (v1.habits.some((h) => h.id === s.id)) continue;
    const mine = tickDays(v1.log, s.id).filter((k) => k > install);
    if (!mine.length) continue;
    const { streak: _s, ...h } = s;
    const habit: V1Habit = { ...h, since: first };
    (mine[mine.length - 1] >= addDays(last, -7) ? out.active : out.old).push(habit);
  }
  return out;
}

/** Make a tick record from a v1 log entry. Its time is the end of its day. */
function tickOf(habitId: string, day: Day, at: Ms, n: number): HabitTick {
  return { id: `tick:${habitId}:${day}`, createdAt: at + n, updatedAt: at + n, deletedAt: null, habitId, day, source: 'backfill' };
}

/**
 * v1 to v2. Habits keep their ids and fields, gain `order`, `activeFrom` and `archivedAt`.
 * Each `log` entry becomes one tick record. Seed habits the user never changed go, with their ticks.
 * Snapshots, freezes and milestones are not stored in v1: `settledThrough` is empty, so the next
 * settle (at launch) writes a snapshot for every closed day from the ticks and the day modes.
 * `best`, `frozen`, `freezes`, `litRun` and `mainBest` are derived from now on and are dropped.
 */
export function migrateHabitsV1(old: Raw, ctx: MigrateCtx): Raw {
  const v1 = asV1(old);
  const gone = untouchedSeed(v1);
  const kept = v1.habits.filter((h) => !gone.has(h.id));
  const back = usedSampleHabits(v1);
  const toHabit = (h: V1Habit, i: number, archivedAt: Ms | null): Habit => ({
    id: h.id, createdAt: ctx.now, updatedAt: ctx.now, deletedAt: null,
    name: h.name, short: h.short.slice(0, 8), time: h.time, days: h.days, pauseIn: h.pauseIn, counts: h.counts, icon: h.icon,
    order: i, activeFrom: h.since, flameFrom: h.since, archivedAt,
  });
  const habits: Habit[] = [...kept, ...back.active].map((h, i) => toHabit(h, i, null));
  const archived: Habit[] = back.old.map((h, i) => toHabit(h, habits.length + i, ctx.now));
  const ids = new Set([...habits, ...archived].map((h) => h.id));
  const ticks: HabitTick[] = [];
  Object.keys(v1.log).sort().forEach((day, i) => {
    for (const id of v1.log[day] ?? []) if (ids.has(id)) ticks.push(tickOf(id, day, ctx.now, i));
  });
  const data: HabitsData = { habits, archived, ticks, snapshots: [], skips: [], celebrations: [], target: v1.target, settledThrough: '' };
  return data as unknown as Raw;
}

/** The v1 seed as a full data object, for a test of the migration. */
export function v1SeedData(today: Day = dayKey()): V1Data {
  const s = v1Seed(today);
  return { ...s, frozen: [], freezes: 2, target: 3, mainBest: 0, settled: addDays(today, -1), litRun: 0 };
}

/** Version 2 to 3: the `skips` list. Everything else stays as it was. */
export function migrateHabitsSkips(old: Raw): Raw {
  return { ...old, skips: Array.isArray(old.skips) ? old.skips : [] };
}
