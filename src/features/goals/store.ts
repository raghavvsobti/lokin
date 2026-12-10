import { isV3 } from '@/features/learn-shape';
import { seedId } from '@/lib/id';
import { create, live, remove, touch, unremove, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted } from '@/lib/store';
import { now, addDays, dayKey, type Day, type Min, type Ms } from '@/lib/time';
import { migrateGoalsV3 } from './migrate';

export type Area = 'Body' | 'Soul' | 'Me';
export const AREAS: readonly Area[] = ['Body', 'Soul', 'Me'];

export type GoalProgress = { mode: 'manual' } | { mode: 'habit'; habitId: string; habitName: string; since: Day } | { mode: 'books' };

/** Days Monday first. */
export type Nudge = { min: Min; days: boolean[] };

export type Goal = BaseRecord & {
  name: string;
  area: Area;
  unit: string;
  /** Above 0. */
  target: number;
  progress: GoalProgress;
  /** Done before the log started, or the last count of a habit that was deleted. */
  base: number;
  startDay: Day;
  dueDay: Day | null;
  /** A deadline typed as words before v3. Shown as is, never parsed. */
  legacyBy?: string;
  nextStep: string;
  nudge: Nudge | null;
  completedAt: Ms | null;
};

export type GoalLog = BaseRecord & { goalId: string; day: Day; delta: number };

export type GoalsData = { goals: Goal[]; logs: GoalLog[] };

declare module '@/lib/store' {
  interface StoreDataMap {
    goals: GoalsData;
  }
}

export const EVERY_DAY = [true, true, true, true, true, true, true];

/** A fresh install: no goals. */
export const empty = (): GoalsData => ({ goals: [], logs: [] });

/** Sample goals from the Goals artboard. */
export const seed = (at: Ms): GoalsData => {
  const today = dayKey(at);
  const sat = [false, false, false, false, false, true, false];
  const g = (slug: string, p: Omit<Goal, keyof BaseRecord | 'completedAt' | 'startDay'>) => create<Goal>({ id: seedId('goals', slug), startDay: addDays(today, -30), completedAt: null, ...p }, at);
  return {
    goals: [
      g('run', { name: 'Run 10 km', area: 'Body', unit: 'km', target: 10, progress: { mode: 'manual' }, base: 5, dueDay: addDays(today, 90), nextStep: '6 km on Saturday', nudge: { min: 420, days: sat } }),
      g('paath', { name: 'Paath pooja, 60 days', area: 'Soul', unit: '', target: 60, progress: { mode: 'manual' }, base: 42, dueDay: addDays(today, 60), nextStep: 'tomorrow at 6:15 am', nudge: { min: 375, days: EVERY_DAY } }),
      g('books', { name: 'Read 12 books', area: 'Me', unit: '', target: 12, progress: { mode: 'books' }, base: 0, dueDay: `${today.slice(0, 4)}-12-31`, nextStep: 'finish chapter 5', nudge: { min: 1290, days: EVERY_DAY } }),
    ],
    logs: [],
  };
};

export type NewGoal = Pick<Goal, 'name' | 'area' | 'unit' | 'target' | 'progress' | 'dueDay' | 'nextStep' | 'nudge'>;

export type GoalsActions = {
  addGoal: (g: NewGoal) => Goal;
  updateGoal: (id: string, patch: Partial<NewGoal> & { base?: number }) => void;
  removeGoal: (id: string) => void;
  restoreGoal: (id: string) => void;
  log: (goalId: string, delta: number) => GoalLog | null;
  undoLog: (logId: string) => void;
  setCompleted: (id: string, at: Ms | null) => void;
  /** A linked habit was deleted: keep the last count and count by hand from here. */
  detachHabit: (id: string, lastCount: number) => void;
};

export const useGoals = persisted('goals', {
  version: 3,
  empty,
  seed,
  migrations: { 2: dropSeedStep(() => seed(now()), empty, ['createdAt', 'updatedAt']), 3: (old, ctx) => (isV3(old) ? old : migrateGoalsV3(old, ctx.now)) as never },
  actions: (set, get): GoalsActions => ({
    addGoal: (g) => {
      const goal = create<Goal>({ ...g, base: 0, startDay: dayKey(), completedAt: null });
      set((s) => ({ goals: [...s.goals, goal] }));
      return goal;
    },
    updateGoal: (id, patch) => set((s) => ({ goals: s.goals.map((g) => (g.id === id ? touch(g, patch) : g)) })),
    removeGoal: (id) => set((s) => ({ goals: s.goals.map((g) => (g.id === id ? remove(g) : g)) })),
    restoreGoal: (id) => set((s) => ({ goals: s.goals.map((g) => (g.id === id ? unremove(g) : g)) })),
    log: (goalId, delta) => {
      if (!live(get().goals).some((g) => g.id === goalId)) return null;
      const row = create<GoalLog>({ goalId, day: dayKey(), delta });
      set((s) => ({ logs: [...s.logs, row] }));
      return row;
    },
    undoLog: (logId) => set((s) => ({ logs: s.logs.map((l) => (l.id === logId ? remove(l) : l)) })),
    setCompleted: (id, at) => set((s) => ({ goals: s.goals.map((g) => (g.id === id && g.completedAt !== at ? { ...touch(g, {}), completedAt: at } : g)) })),
    detachHabit: (id, lastCount) => set((s) => ({ goals: s.goals.map((g) => (g.id === id ? touch(g, { progress: { mode: 'manual' }, base: lastCount }) : g)) })),
  }),
});
