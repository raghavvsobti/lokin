import { isPlain, type Raw } from '@/lib/deep';
import { newId } from '@/lib/id';
import { create, touch, type BaseRecord } from '@/lib/record';
import { persisted } from '@/lib/store';
import { addDays, atMin, dayKey, now, weekday, type Day, type Ms } from '@/lib/time';

import { byId, byName, slugOf } from './library';

export type DayType = 'Push' | 'Pull' | 'Legs' | 'Upper' | 'Lower' | 'Full body' | 'Rest';
export const DAY_TYPES: DayType[] = ['Push', 'Pull', 'Legs', 'Upper', 'Lower', 'Full body', 'Rest'];
export type Split = 'PPL' | 'Upper lower' | 'Full body' | 'Custom';
export const SPLITS: Split[] = ['PPL', 'Upper lower', 'Full body', 'Custom'];
export type Units = 'kg' | 'lb';

/** One weekday of the plan. `exercises` holds library ids. `id` only on days carried over from v1 that had one. */
export type PlanDay = { type: DayType; exercises: string[]; id?: string };
/** Per exercise settings. `restSec` null means the plan's default rest. */
export type ExerciseCfg = { sets: number; reps: number; weightKg: number; restSec: number | null };
export type SetLog = { exerciseId: string; index: number; reps: number; weightKg: number; doneAt: Ms };

/** One workout. Dated by the day it started, so a session across midnight keeps its date. */
export type GymSession = BaseRecord & {
  date: Day;
  dayIndex: number;
  type: DayType;
  startedAt: Ms;
  endedAt: Ms | null;
  status: 'active' | 'done' | 'discarded';
  sets: SetLog[];
  restEndsAt: Ms | null;
  /** What the rest notification says. */
  restNext: string;
};

export type GymData = {
  split: Split;
  /** Seven days, Monday first. Empty means no plan yet. */
  days: PlanDay[];
  cfg: Record<string, ExerciseCfg>;
  defaultRestSec: number;
  units: Units;
  alarmId: string | null;
  sessions: GymSession[];
};

export type PlanDraft = Pick<GymData, 'split' | 'days' | 'defaultRestSec' | 'units' | 'alarmId'>;

export type GymActions = {
  savePlan: (p: PlanDraft) => void;
  setCfg: (exerciseId: string, p: Partial<ExerciseCfg>) => void;
  setUnits: (u: Units) => void;
  toggleEx: (day: number, id: string) => void;
  swapEx: (day: number, from: string, to: string) => void;
  setDayType: (day: number, type: DayType) => void;
  /** Ticks (or unticks) one set, starting the session if there is none. */
  tickSet: (day: number, exerciseId: string, index: number, planned: { reps: number; weightKg: number }, restSec: number, next: string) => void;
  editSet: (sessionId: string, exerciseId: string, index: number, p: { reps: number; weightKg: number }) => void;
  startRest: (sessionId: string, sec: number, next: string) => void;
  skipRest: (sessionId: string) => void;
  finish: (sessionId: string) => GymSession | null;
  reopen: (sessionId: string) => void;
  discard: (sessionId: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    gym: GymData;
  }
}

export const TEMPLATE: Record<Exclude<Split, 'Custom'>, DayType[]> = {
  PPL: ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs', 'Rest'],
  'Upper lower': ['Upper', 'Lower', 'Rest', 'Upper', 'Lower', 'Rest', 'Rest'],
  'Full body': ['Full body', 'Rest', 'Full body', 'Rest', 'Full body', 'Rest', 'Rest'],
};

const ids = (names: string[]): string[] => names.map(slugOf);
export const DEFAULT_EX: Record<DayType, string[]> = {
  Push: ids(['Bench press', 'Shoulder press', 'Incline press', 'Cable fly', 'Lateral raise', 'Tricep pushdown']),
  Pull: ids(['Lat pulldown', 'Seated row', 'Deadlift', 'Face pull', 'Bicep curl', 'Hammer curl']),
  Legs: ids(['Squat', 'Lunges', 'Calf raise', 'Leg press', 'Romanian deadlift', 'Leg curl']),
  Upper: ids(['Bench press', 'Lat pulldown', 'Shoulder press', 'Seated row', 'Bicep curl', 'Tricep pushdown']),
  Lower: ids(['Squat', 'Romanian deadlift', 'Leg press', 'Lunges', 'Calf raise', 'Plank']),
  'Full body': ids(['Squat', 'Bench press', 'Seated row', 'Shoulder press', 'Romanian deadlift', 'Plank']),
  Rest: [],
};

export const FOCUS: Record<DayType, string> = {
  Push: 'Chest, shoulders and triceps', Pull: 'Back and biceps', Legs: 'Legs and glutes', Upper: 'Upper body', Lower: 'Lower body', 'Full body': 'Whole body', Rest: 'Recover. Walk, stretch, sleep well',
};

export const planFrom = (types: DayType[]): PlanDay[] => types.map((type) => ({ type, exercises: [...DEFAULT_EX[type]] }));

const REST_DAY: PlanDay = Object.freeze({ type: 'Rest', exercises: [] }) as PlanDay;
/** The plan for one weekday (0 Monday). A plan with no day there reads as rest. */
export const planDay = (days: readonly PlanDay[], i: number): PlanDay => days[i] ?? REST_DAY;

/** The settings of an exercise, or its default. */
export function cfgOf(cfg: Record<string, ExerciseCfg>, id: string): ExerciseCfg {
  const bodyOnly = byId(id)?.gear === 'Body weight';
  return cfg[id] ?? { sets: 3, reps: bodyOnly ? 12 : 10, weightKg: bodyOnly ? 0 : 10, restSec: null };
}

/** A fresh install: no plan, no sessions. */
export const empty = (): GymData => ({ split: 'PPL', days: [], cfg: {}, defaultRestSec: 90, units: 'kg', alarmId: null, sessions: [] });

const SEED_CFG: Record<string, [number, number, number]> = {
  'Lat pulldown': [3, 12, 45], 'Seated row': [3, 10, 50], Deadlift: [3, 5, 80], 'Face pull': [3, 15, 15], 'Bicep curl': [3, 12, 12], 'Hammer curl': [3, 12, 10],
  'Bench press': [3, 8, 50], 'Shoulder press': [3, 10, 14], 'Incline press': [3, 10, 16], 'Cable fly': [3, 12, 10], 'Lateral raise': [3, 15, 6], 'Tricep pushdown': [3, 12, 20],
  Squat: [3, 8, 70], Lunges: [3, 10, 12], 'Calf raise': [3, 15, 40], 'Leg press': [3, 10, 100], 'Romanian deadlift': [3, 10, 60], 'Leg curl': [3, 12, 30],
};
const seedCfg = (): Record<string, ExerciseCfg> => Object.fromEntries(Object.entries(SEED_CFG).map(([n, [sets, reps, weightKg]]) => [slugOf(n), { sets, reps, weightKg, restSec: null }]));

/** The Gym artboards: a push, pull, legs plan and the last 13 days of workouts, a little lighter the further back. */
export const seed = (at: Ms): GymData => {
  const today = dayKey(at);
  const days = planFrom(TEMPLATE.PPL);
  const cfg = seedCfg();
  const sessions: GymSession[] = [];
  for (let ago = 13; ago >= 1; ago--) {
    const date = addDays(today, -ago);
    const idx = weekday(date);
    const p = planDay(days, idx);
    if (p.type === 'Rest') continue;
    const start = atMin(date, 7 * 60);
    const minutes = ago === 1 ? 52 : 48 + (ago % 9);
    sessions.push({
      id: `seed:gym:${date}`, createdAt: at, updatedAt: at, deletedAt: null, date, dayIndex: idx, type: p.type, startedAt: start, endedAt: start + minutes * 60_000, status: 'done',
      sets: p.exercises.flatMap((id) => {
        const c = cfgOf(cfg, id);
        return Array.from({ length: c.sets }, (_, i): SetLog => ({ exerciseId: id, index: i, reps: c.reps, weightKg: Math.max(0, c.weightKg - (ago > 7 ? 5 : 2.5)), doneAt: start + (i + 1) * 60_000 }));
      }),
      restEndsAt: null, restNext: '',
    });
  }
  return { split: 'PPL', days, cfg, defaultRestSec: 90, units: 'kg', alarmId: null, sessions };
};

/* ---------- v1 -> v2 ---------- */

type V1Day = { type: DayType; ex: string[] };
const toIds = (names: unknown): string[] => (Array.isArray(names) ? names.filter((n): n is string => typeof n === 'string').map((n) => byName(n)?.id ?? slugOf(n)) : []);

/**
 * v1 to v2: the plan keeps its picks as library ids, workouts become done sessions with the weight
 * the old log kept. The first APK's sample rows were already removed by the central legacy step
 * (`src/lib/legacy-seeds.ts`), so everything left here is the user's and is kept, ids included.
 */
export const migrate2 = (old: Raw, ctx: { now: Ms }): Raw => {
  const at = ctx.now;
  const log = (Array.isArray(old.log) ? old.log.filter(isPlain) : []) as Raw[];
  const cfgOld = isPlain(old.cfg) ? old.cfg : {};
  const days = (Array.isArray(old.days) ? old.days.filter(isPlain) : []) as unknown as (V1Day & { id?: unknown })[];
  const sessions = log.map((w): GymSession => {
    const date = String(w.date);
    const start = atMin(date, 7 * 60);
    const lifts = isPlain(w.lifts) ? w.lifts : {};
    const minutes = typeof w.minutes === 'number' ? w.minutes : 45;
    return {
      id: typeof w.id === 'string' ? w.id : newId(), createdAt: at, updatedAt: at, deletedAt: null, date, dayIndex: typeof w.day === 'number' ? w.day : weekday(date),
      type: (DAY_TYPES as string[]).includes(String(w.type)) ? (w.type as DayType) : 'Full body', startedAt: start, endedAt: start + minutes * 60_000, status: 'done',
      sets: Object.entries(lifts).flatMap(([name, l]) => {
        const lift = isPlain(l) ? l : {};
        const sets = typeof lift.sets === 'number' ? lift.sets : 0;
        const cfg = isPlain(cfgOld[name]) ? (cfgOld[name] as Raw) : {};
        return Array.from({ length: sets }, (_, i): SetLog => ({ exerciseId: byName(name)?.id ?? slugOf(name), index: i, reps: typeof cfg.reps === 'number' ? cfg.reps : 10, weightKg: typeof lift.kg === 'number' ? lift.kg : 0, doneAt: start + (i + 1) * 60_000 }));
      }),
      restEndsAt: null, restNext: '',
    };
  });
  const cfg = Object.fromEntries(Object.entries(cfgOld).filter(([, v]) => isPlain(v)).map(([n, v]) => {
    const c = v as Raw;
    return [byName(n)?.id ?? slugOf(n), { sets: Number(c.sets) || 3, reps: Number(c.reps) || 10, weightKg: Number(c.kg) || 0, restSec: typeof c.rest === 'number' ? c.rest : null }];
  }));
  return {
    split: SPLITS.includes(old.split as Split) ? old.split : 'PPL',
    days: days.map((d): PlanDay => ({
      ...(typeof d.id === 'string' ? { id: d.id } : {}),
      type: (DAY_TYPES as string[]).includes(String(d.type)) ? d.type : 'Rest',
      exercises: toIds(d.ex),
    })),
    cfg,
    defaultRestSec: typeof old.rest === 'number' ? old.rest : 90,
    units: old.units === 'lb' ? 'lb' : 'kg',
    alarmId: null,
    sessions,
  } as unknown as Raw;
};

const activeOf = (list: readonly GymSession[], dayIndex?: number): GymSession | undefined =>
  list.find((s) => s.deletedAt === null && s.status === 'active' && (dayIndex === undefined || s.dayIndex === dayIndex));

export { activeOf };

export const useGym = persisted('gym', {
  version: 2,
  empty,
  seed,
  migrations: { 2: migrate2 },
  actions: (set, get): GymActions => {
    const patchSession = (id: string, fn: (s: GymSession) => GymSession) => set((d) => ({ sessions: d.sessions.map((s) => (s.id === id ? fn(s) : s)) }));
    return {
      savePlan: (p) => set(() => ({ split: p.split, days: p.days, defaultRestSec: p.defaultRestSec, units: p.units, alarmId: p.alarmId })),
      setCfg: (id, p) => set((s) => ({ cfg: { ...s.cfg, [id]: { ...cfgOf(s.cfg, id), ...p } } })),
      setUnits: (units) => set({ units }),
      toggleEx: (day, id) => set((s) => ({ days: s.days.map((d, i) => (i !== day ? d : { ...d, exercises: d.exercises.includes(id) ? d.exercises.filter((x) => x !== id) : [...d.exercises, id] })) })),
      swapEx: (day, from, to) => set((s) => ({ days: s.days.map((d, i) => (i !== day || d.exercises.includes(to) ? d : { ...d, exercises: d.exercises.map((x) => (x === from ? to : x)) })) })),
      setDayType: (day, type) => set((s) => ({ split: 'Custom', days: s.days.map((d, i) => (i === day ? { type, exercises: [...DEFAULT_EX[type]] } : d)) })),
      tickSet: (day, exerciseId, index, planned, restSec, next) => {
        const at = now();
        // One active session at a time. An open session of another day is closed first: logged when it
        // has ticked sets, dropped when it has none. A tick never lands in another day's session.
        const other = get().sessions.find((x) => x.deletedAt === null && x.status === 'active' && x.dayIndex !== day);
        if (other) {
          const last = other.sets.length ? Math.max(...other.sets.map((x) => x.doneAt)) : at;
          set((s) => ({ sessions: s.sessions.map((x) => (x.id !== other.id ? x : other.sets.length
            ? touch(x, { status: 'done', endedAt: last, restEndsAt: null, restNext: '' }, at)
            : { ...touch(x, { status: 'discarded', restEndsAt: null }, at), deletedAt: at })) }));
        }
        const open = activeOf(get().sessions, day);
        const session = open ?? create<GymSession>({
          date: dayKey(at), dayIndex: day, type: planDay(get().days, day).type, startedAt: at, endedAt: null, status: 'active', sets: [], restEndsAt: null, restNext: '',
        }, at);
        const has = session.sets.some((x) => x.exerciseId === exerciseId && x.index === index);
        const sets = has
          ? session.sets.filter((x) => !(x.exerciseId === exerciseId && x.index === index))
          : [...session.sets, { exerciseId, index, reps: planned.reps, weightKg: planned.weightKg, doneAt: at }];
        const next2 = touch(session, { sets, restEndsAt: has ? session.restEndsAt : at + restSec * 1000, restNext: has ? session.restNext : next }, at);
        set((s) => ({ sessions: open ? s.sessions.map((x) => (x.id === open.id ? next2 : x)) : [...s.sessions, next2] }));
      },
      editSet: (sid, exerciseId, index, p) => patchSession(sid, (s) => touch(s, { sets: s.sets.map((x) => (x.exerciseId === exerciseId && x.index === index ? { ...x, ...p } : x)) })),
      startRest: (sid, sec, next) => patchSession(sid, (s) => touch(s, { restEndsAt: now() + sec * 1000, restNext: next })),
      skipRest: (sid) => patchSession(sid, (s) => touch(s, { restEndsAt: null, restNext: '' })),
      finish: (sid) => {
        const s = get().sessions.find((x) => x.id === sid);
        if (!s) return null;
        const last = s.sets.length ? Math.max(...s.sets.map((x) => x.doneAt)) : now();
        const endedAt = now() - s.startedAt > 12 * 3_600_000 ? last : now();
        const done = touch(s, { status: 'done', endedAt, restEndsAt: null, restNext: '' });
        patchSession(sid, () => done);
        return done;
      },
      reopen: (sid) => patchSession(sid, (s) => touch(s, { status: 'active', endedAt: null })),
      discard: (sid) => patchSession(sid, (s) => ({ ...touch(s, { status: 'discarded', restEndsAt: null }), deletedAt: now() })),
    };
  },
});
