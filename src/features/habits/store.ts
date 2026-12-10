import { dropSeedStep, persisted, uid } from '@/lib/store';
import { addDays, EVERY_DAY, today as todayKey, wd } from '@/features/today/dates';
import { dayState, habitStreak, mainStreak } from './streak';
import type { Habit, HabitsData, Mode, Target } from './types';

export type { Habit, Mode, Target } from './types';

/* ---------- first-run seed: the artboard's routine, with history ---------- */

const MON_SAT = [true, true, true, true, true, true, false];
const MON_FRI = [true, true, true, true, true, false, false];

type SeedSpec = Omit<Habit, 'since'> & { streak: number };

const SPECS: SeedSpec[] = [
  { id: 'wake', name: 'Wake up', short: 'Wake', time: 360, days: EVERY_DAY, pauseIn: ['Sick'], counts: true, icon: 'Sun', best: 30, streak: 24 },
  { id: 'pooja', name: 'Paath pooja', short: 'Pooja', time: 375, days: EVERY_DAY, pauseIn: ['Sick'], counts: true, icon: 'Lotus', best: 41, streak: 41 },
  { id: 'gym', name: 'Gym', short: 'Gym', time: 420, days: MON_SAT, pauseIn: ['Sick', 'Travel'], counts: true, icon: 'Dumbbell', best: 41, streak: 12 },
  { id: 'office', name: 'Office', short: 'Office', time: 600, days: MON_FRI, pauseIn: ['Sick', 'Travel', 'Holiday'], counts: true, icon: 'Briefcase', best: 22, streak: 9 },
  { id: 'read', name: 'Read', short: 'Read', time: 1290, days: EVERY_DAY, pauseIn: ['Sick'], counts: true, icon: 'Book', best: 19, streak: 6 },
];

/** A fresh install: no habits, no history, no freezes. */
export const empty = (): HabitsData => ({ habits: [], log: {}, frozen: [], freezes: 0, target: 3, mainBest: 0, settled: '', litRun: 0 });

/** Builds a history that gives the artboard's numbers on day one: Wake 24, Pooja 41, Gym 12, Office 9, Read 6, three ticked today. */
export function seed(): HabitsData {
  const now = todayKey();
  const since = addDays(now, -90);
  const habits: Habit[] = SPECS.map(({ streak: _s, ...h }) => ({ ...h, since }));
  const log: Record<string, string[]> = {};
  const mark = (id: string, k: string) => { (log[k] ??= []).push(id); };
  let wakeMiss = '';
  for (const s of SPECS) {
    let count = 0;
    let missed = false;
    let older = 0;
    for (let k = addDays(now, -1); k >= since; k = addDays(k, -1)) {
      if (!s.days[wd(k)]) continue;
      if (count < s.streak) { mark(s.id, k); count++; continue; }
      if (!missed) { missed = true; if (s.id === 'wake') wakeMiss = k; continue; }
      if (++older % 11 !== 0) mark(s.id, k);
    }
  }
  // 24 days ago only wake and pooja happened, so the day streak is 23 before today (24 once today lights).
  const breakDay = addDays(now, -24);
  log[breakDay] = (log[breakDay] ?? []).filter((id) => id === 'pooja' || id === 'wake');
  if (wakeMiss) log[wakeMiss] = (log[wakeMiss] ?? []).filter((id) => id === 'pooja');
  for (const id of ['wake', 'pooja', 'gym']) {
    const h = habits.find((x) => x.id === id)!;
    if (h.days[wd(now)]) mark(id, now);
  }
  const data: HabitsData = { habits, log, frozen: [], freezes: 2, target: 3, mainBest: 0, settled: addDays(now, -1), litRun: 0 };
  // Any open day inside the seeded run was saved by a freeze.
  for (let k = addDays(now, -1); k > breakDay; k = addDays(k, -1)) {
    if (dayState(data, k, {}) === 'open') data.frozen.push(k);
  }
  data.mainBest = mainStreak(data, {}, now).n;
  return data;
}

/* ---------- store ---------- */

type HabitsActions = {
  /** Tick or untick. Returns the habit's new streak when it was ticked. */
  toggle: (id: string, k: string, modeDays: Record<string, Mode>) => number | null;
  add: (h: Omit<Habit, 'id' | 'best' | 'since'>) => string;
  update: (id: string, p: Partial<Habit>) => void;
  remove: (id: string) => void;
  move: (from: number, to: number) => void;
  setTarget: (t: Target) => void;
  /** Applies freezes to missed days and earns new ones. Run on app open. */
  settle: (modeDays: Record<string, Mode>) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    habits: HabitsData;
  }
}

export const useHabits = persisted('habits', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set, get): HabitsActions => ({
  toggle: (id, k, modeDays) => {
    const s = get();
    const day = s.log[k] ?? [];
    const on = !day.includes(id);
    const log = { ...s.log, [k]: on ? [...day, id] : day.filter((x) => x !== id) };
    const next = { ...s, log };
    const h = s.habits.find((x) => x.id === id);
    if (!h) return null;
    const n = habitStreak(next, h, modeDays);
    const main = mainStreak(next, modeDays).n;
    set({ log, habits: s.habits.map((x) => (x.id === id ? { ...x, best: Math.max(x.best, n) } : x)), mainBest: Math.max(s.mainBest, main) });
    return on ? n : null;
  },
  add: (h) => {
    const id = uid();
    set((s) => ({ habits: [...s.habits, { ...h, id, best: 0, since: todayKey() }] }));
    return id;
  },
  update: (id, p) => set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, ...p } : h)) })),
  remove: (id) => set((s) => ({ habits: s.habits.filter((h) => h.id !== id) })),
  move: (from, to) =>
    set((s) => {
      const list = [...s.habits];
      const [it] = list.splice(from, 1);
      list.splice(Math.max(0, Math.min(list.length, to)), 0, it);
      return { habits: list };
    }),
  setTarget: (target) => set({ target }),
  settle: (modeDays) => {
    const s = get();
    const now = todayKey();
    if (!s.settled) return set({ settled: addDays(now, -1) });
    let { freezes, litRun } = s;
    const frozen = [...s.frozen];
    for (let k = addDays(s.settled, 1); k < now; k = addDays(k, 1)) {
      const st = dayState({ ...s, frozen }, k, modeDays);
      if (st === 'lit') {
        litRun++;
        if (litRun % 7 === 0) freezes = Math.min(2, freezes + 1);
      } else if (st === 'open') {
        if (freezes > 0) { frozen.push(k); freezes--; } else litRun = 0;
      }
    }
    set({ frozen, freezes, litRun, settled: addDays(now, -1) });
  },
  }),
});

export const useHabit = (id: string | undefined) => useHabits((s) => s.habits.find((h) => h.id === id));

export const TARGET_LABEL: Record<string, string> = { '1': '1 habit a day', '3': '3 habits a day', all: 'All habits' };
