import { addDays, dayKey, fromKey, weekday } from '@/features/glow/dates';
import { dropSeedStep, persisted } from '@/lib/store';
import { byName } from './library';

export type DayType = 'Push' | 'Pull' | 'Legs' | 'Upper' | 'Lower' | 'Full body' | 'Rest';
export const DAY_TYPES: DayType[] = ['Push', 'Pull', 'Legs', 'Upper', 'Lower', 'Full body', 'Rest'];
export type Split = 'PPL' | 'Upper lower' | 'Full body' | 'Custom';
export const SPLITS: Split[] = ['PPL', 'Upper lower', 'Full body', 'Custom'];
export type Units = 'kg' | 'lb';

export type PlanDay = { type: DayType; ex: string[] };
export type Cfg = { sets: number; reps: number; kg: number; rest?: number };
export type Workout = { date: string; day: number; type: DayType; minutes: number; lifts: Record<string, { kg: number; sets: number }> };
export type Session = { key: string; done: Record<string, boolean>; started: number };

const TEMPLATE: Record<Exclude<Split, 'Custom'>, DayType[]> = {
  PPL: ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs', 'Rest'],
  'Upper lower': ['Upper', 'Lower', 'Rest', 'Upper', 'Lower', 'Rest', 'Rest'],
  'Full body': ['Full body', 'Rest', 'Full body', 'Rest', 'Full body', 'Rest', 'Rest'],
};

export const DEFAULT_EX: Record<DayType, string[]> = {
  Push: ['Bench press', 'Shoulder press', 'Incline press', 'Cable fly', 'Lateral raise', 'Tricep pushdown'],
  Pull: ['Lat pulldown', 'Seated row', 'Deadlift', 'Face pull', 'Bicep curl', 'Hammer curl'],
  Legs: ['Squat', 'Lunges', 'Calf raise', 'Leg press', 'Romanian deadlift', 'Leg curl'],
  Upper: ['Bench press', 'Lat pulldown', 'Shoulder press', 'Seated row', 'Bicep curl', 'Tricep pushdown'],
  Lower: ['Squat', 'Romanian deadlift', 'Leg press', 'Lunges', 'Calf raise', 'Plank'],
  'Full body': ['Squat', 'Bench press', 'Seated row', 'Shoulder press', 'Romanian deadlift', 'Plank'],
  Rest: [],
};

export const FOCUS: Record<DayType, string> = {
  Push: 'Chest, shoulders and triceps', Pull: 'Back and biceps', Legs: 'Legs and glutes', Upper: 'Upper body', Lower: 'Lower body', 'Full body': 'Whole body', Rest: 'Recover. Walk, stretch, sleep well',
};

const SPLIT_TEXT: Record<Split, string> = { PPL: 'Push, pull, legs', 'Upper lower': 'Upper, lower', 'Full body': 'Full body', Custom: 'Custom split' };

const SEED_CFG: Record<string, Cfg> = {
  'Lat pulldown': { sets: 3, reps: 12, kg: 45 }, 'Seated row': { sets: 3, reps: 10, kg: 50 }, Deadlift: { sets: 3, reps: 5, kg: 80 },
  'Face pull': { sets: 3, reps: 15, kg: 15 }, 'Bicep curl': { sets: 3, reps: 12, kg: 12 }, 'Hammer curl': { sets: 3, reps: 12, kg: 10 },
  'Bench press': { sets: 3, reps: 8, kg: 50 }, 'Shoulder press': { sets: 3, reps: 10, kg: 14 }, 'Incline press': { sets: 3, reps: 10, kg: 16 },
  'Cable fly': { sets: 3, reps: 12, kg: 10 }, 'Lateral raise': { sets: 3, reps: 15, kg: 6 }, 'Tricep pushdown': { sets: 3, reps: 12, kg: 20 },
  Squat: { sets: 3, reps: 8, kg: 70 }, Lunges: { sets: 3, reps: 10, kg: 12 }, 'Calf raise': { sets: 3, reps: 15, kg: 40 },
  'Leg press': { sets: 3, reps: 10, kg: 100 }, 'Romanian deadlift': { sets: 3, reps: 10, kg: 60 }, 'Leg curl': { sets: 3, reps: 12, kg: 30 },
};

export const cfgOf = (cfg: Record<string, Cfg>, name: string): Cfg => cfg[name] ?? { sets: 3, reps: byName(name)?.gear === 'Body weight' ? 12 : 10, kg: byName(name)?.gear === 'Body weight' ? 0 : 10 };

/** The plan for one weekday (0 Monday). A plan with no day there reads as rest. */
const REST_DAY: PlanDay = Object.freeze({ type: 'Rest', ex: [] }) as PlanDay;
export const planDay = (days: PlanDay[], i: number): PlanDay => days[i] ?? REST_DAY;

const planFrom = (types: DayType[]): PlanDay[] => types.map((type) => ({ type, ex: [...DEFAULT_EX[type]] }));

type GymData = {
  split: Split;
  days: PlanDay[];
  cfg: Record<string, Cfg>;
  rest: number;
  units: Units;
  alarm: string;
  session: Session | null;
  log: Workout[];
};
type GymActions = {
  setSplit: (s: Split) => void;
  setDays: (d: PlanDay[], split: Split) => void;
  cycleType: (day: number) => void;
  toggleEx: (day: number, name: string) => void;
  swapEx: (day: number, from: string, to: string) => void;
  setCfg: (name: string, p: Partial<Cfg>) => void;
  setRest: (s: number) => void;
  setUnits: (u: Units) => void;
  tick: (day: number, setKey: string) => void;
  finish: (day: number) => boolean;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    gym: GymData;
  }
}

/** A fresh install: no plan, no workouts. */
export const empty = (): GymData => ({ split: 'PPL', days: [], cfg: {}, rest: 90, units: 'kg', alarm: '6:50 am', session: null, log: [] });

/** The Gym artboards: a push, pull, legs plan and the last 13 days of workouts, a little lighter the further back. */
export const seed = (): GymData => {
  const days = planFrom(TEMPLATE.PPL);
  const log = Array.from({ length: 13 }, (_, i) => 13 - i)
    .map((ago): Workout | null => {
      const d = addDays(new Date(), -ago);
      const day = weekday(d);
      const p = planDay(days, day);
      if (p.type === 'Rest') return null;
      const lifts = Object.fromEntries(p.ex.map((n) => { const c = cfgOf(SEED_CFG, n); return [n, { kg: Math.max(0, c.kg - (ago > 7 ? 5 : 2.5)), sets: c.sets }]; }));
      return { date: dayKey(d), day, type: p.type, minutes: ago === 1 ? 52 : 48 + (ago % 9), lifts };
    })
    .filter((w): w is Workout => !!w);
  return { split: 'PPL', days, cfg: SEED_CFG, rest: 90, units: 'kg', alarm: '6:50 am', session: null, log };
};

export const sessionKey = (day: number) => `${dayKey()}:${day}`;

export const useGym = persisted('gym', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set, get): GymActions => ({
  setSplit: (split) => set((s) => (split === 'Custom' ? { split } : { split, days: planFrom(TEMPLATE[split]) })),
  setDays: (days, split) => set({ days, split }),
  cycleType: (day) => set((s) => ({
    split: 'Custom',
    days: s.days.map((d, i) => {
      if (i !== day) return d;
      const type = DAY_TYPES[(DAY_TYPES.indexOf(d.type) + 1) % DAY_TYPES.length];
      return { type, ex: [...DEFAULT_EX[type]] };
    }),
  })),
  toggleEx: (day, name) => set((s) => ({ days: s.days.map((d, i) => (i !== day ? d : { ...d, ex: d.ex.includes(name) ? d.ex.filter((x) => x !== name) : [...d.ex, name] })) })),
  swapEx: (day, from, to) => set((s) => ({ days: s.days.map((d, i) => (i !== day ? d : { ...d, ex: d.ex.includes(to) ? d.ex.filter((x) => x !== from) : d.ex.map((x) => (x === from ? to : x)) })) })),
  setCfg: (name, p) => set((s) => ({ cfg: { ...s.cfg, [name]: { ...cfgOf(s.cfg, name), ...p } } })),
  setRest: (rest) => set({ rest }),
  setUnits: (units) => set({ units }),
  tick: (day, k) => set((s) => {
    const key = sessionKey(day);
    const cur = s.session?.key === key ? s.session : { key, done: {}, started: Date.now() };
    return { session: { ...cur, done: { ...cur.done, [k]: !cur.done[k] } } };
  }),
  finish: (day) => {
    const s = get();
    const sess = s.session?.key === sessionKey(day) ? s.session : null;
    const p = planDay(s.days, day);
    if (!sess || !p) return false;
    const lifts: Workout['lifts'] = {};
    p.ex.forEach((n, i) => {
      const sets = Object.keys(sess.done).filter((k) => sess.done[k] && k.startsWith(`${i}-`)).length;
      if (sets) lifts[n] = { kg: cfgOf(s.cfg, n).kg, sets };
    });
    set({ session: null });
    if (!Object.keys(lifts).length) return false;
    const minutes = Math.max(1, Math.round((Date.now() - sess.started) / 60000));
    set((x) => ({ log: [...x.log.filter((w) => w.date > dayKey(addDays(new Date(), -365))), { date: dayKey(), day, type: p.type, minutes, lifts }] }));
    return true;
  },
  }),
});

/* ---------- derived ---------- */

export const splitText = (split: Split, days: PlanDay[]) => `${SPLIT_TEXT[split]}. ${days.filter((d) => d.type !== 'Rest').length} days a week`;
export const dayTitle = (t: DayType) => (t === 'Rest' ? 'Rest day' : `${t} day`);
export const tileLabel = (t: DayType) => (t === 'Full body' ? 'Full' : t);

/** 'Squat, lunges, calf raise and 3 more' */
export function exList(ex: string[]) {
  const head = ex.slice(0, 3).map((x, i) => (i ? x.toLowerCase() : x)).join(', ');
  return ex.length > 3 ? `${head} and ${ex.length - 3} more` : head;
}

/** Weight in the chosen unit, e.g. '45 kg', '99 lb'. */
export function weight(kg: number, u: Units) {
  const v = u === 'kg' ? kg : Math.round(kg * 2.20462 * 2) / 2;
  return `${v} ${u}`;
}
export const toKg = (v: number, u: Units) => (u === 'kg' ? v : Math.round((v / 2.20462) * 4) / 4);
export const fromKg = (kg: number, u: Units) => (u === 'kg' ? kg : Math.round(kg * 2.20462 * 2) / 2);

/** '3 × 12 at 45 kg' */
export const setsText = (c: Cfg, u: Units) => `${c.sets} × ${c.reps}${c.kg ? ` at ${weight(c.kg, u)}` : ''}`;

export const lastTime = (log: Workout[], name: string, before = dayKey()) =>
  [...log].reverse().find((w) => w.date < before && w.lifts[name])?.lifts[name] ?? null;

/** Week stats for the Gym era screen. */
export function weekStats(log: Workout[], days: PlanDay[]) {
  const today = new Date();
  const monday = dayKey(addDays(today, -weekday(today)));
  const doneDates = new Set(log.map((w) => w.date));
  const thisWeek = log.filter((w) => w.date >= monday).length;
  const planned = days.filter((d) => d.type !== 'Rest').length;

  let streak = doneDates.has(dayKey(today)) ? 1 : 0;
  for (let i = 1; i < 400; i++) {
    const d = addDays(today, -i);
    if (doneDates.has(dayKey(d))) streak++;
    else if (planDay(days, weekday(d)).type === 'Rest') streak++;
    else break;
  }

  // Biggest jump between the last two sessions of any lift (heavier lift wins ties).
  let best: { name: string; gain: number; kg: number } | null = null;
  const names = new Set(log.flatMap((w) => Object.keys(w.lifts)));
  names.forEach((n) => {
    const hits = log.filter((w) => w.lifts[n]).sort((a, b) => a.date.localeCompare(b.date));
    if (hits.length < 2) return;
    const a = hits[hits.length - 2].lifts[n].kg;
    const b = hits[hits.length - 1].lifts[n].kg;
    if (b - a > 0 && (!best || b - a > best.gain || (b - a === best.gain && b > best.kg))) best = { name: n, gain: b - a, kg: b };
  });

  const doneThisWeek = (dayIdx: number) => {
    const d = dayKey(addDays(fromKey(monday), dayIdx));
    return doneDates.has(d);
  };
  return { thisWeek, planned, streak, best: best as { name: string; gain: number; kg: number } | null, doneThisWeek };
}
