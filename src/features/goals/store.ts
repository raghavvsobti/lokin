import { cancel, scheduleDaily } from '@/lib/notify';
import { dropSeedStep, persisted, uid } from '@/lib/store';

export type Area = 'Body' | 'Soul' | 'Me';
export const AREAS: readonly Area[] = ['Body', 'Soul', 'Me'];

export type Goal = {
  id: string;
  kind: 'Goal' | 'Skill';
  name: string;
  area: Area;
  done: number;
  target: number;
  /** Shown after the numbers, e.g. "km" in "5 of 10 km". */
  unit: string;
  /** Goal: by when. Skill: how often you practice. */
  by: string;
  next: string;
  nudge: string;
  notifId: string | null;
  /** Progress comes from Reading era (books finished this year). */
  link?: 'books';
};

type GoalsData = { goals: Goal[] };
type GoalsActions = {
  upsert: (g: Omit<Goal, 'id' | 'notifId'> & { id?: string }) => string;
  remove: (id: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    goals: GoalsData;
  }
}

/** A fresh install: no goals. */
export const empty = (): GoalsData => ({ goals: [] });

/** Sample goals from the Goals artboard. */
export const seed = (): GoalsData => ({
  goals: [
    { id: 'run', kind: 'Goal', name: 'Run 10 km', area: 'Body', done: 5, target: 10, unit: 'km', by: 'March', next: '6 km on Saturday', nudge: 'Saturday, 7 am', notifId: null },
    { id: 'paath', kind: 'Goal', name: 'Paath pooja, 60 days', area: 'Soul', done: 42, target: 60, unit: '', by: 'February', next: 'tomorrow at 6:15 am', nudge: 'Daily, 6:15 am', notifId: null },
    { id: 'books', kind: 'Goal', name: 'Read 12 books', area: 'Me', done: 9, target: 12, unit: '', by: '31 December', next: 'finish chapter 5', nudge: 'Daily, 9:30 pm', notifId: null, link: 'books' },
  ],
});

/** "Saturday, 7 am" -> "7:00 am". Null when there is no time in it. */
export function clockOf(s: string): string | null {
  const m = s.toLowerCase().match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  return m ? `${Number(m[1])}:${m[2] ?? '00'} ${m[3]}` : null;
}

/** First number and the word after it: "Run 10 km" -> 10, "km"; "20 hours" -> 20, "hours". */
export function numberOf(s: string): { n: number; unit: string } | null {
  const m = s.match(/(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?/);
  return m ? { n: Number(m[1]), unit: m[2] ?? '' } : null;
}

export const useGoals = persisted('goals', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set, get): GoalsActions => ({
    upsert: (g) => {
      const id = g.id ?? uid();
      const old = get().goals.find((x) => x.id === id);
      const next: Goal = { ...g, id, notifId: old?.notifId ?? null };
      set((s) => ({ goals: old ? s.goals.map((x) => (x.id === id ? next : x)) : [...s.goals, next] }));
      // Re-plan the daily nudge. It fires at the time named in "Nudge me".
      (async () => {
        await cancel(old?.notifId);
        const at = clockOf(g.nudge);
        const nid = at ? await scheduleDaily('streak', g.name, `Next: ${g.next}`, at, 'Goals') : null;
        set((s) => ({ goals: s.goals.map((x) => (x.id === id ? { ...x, notifId: nid } : x)) }));
      })().catch(() => {});
      return id;
    },
    remove: (id) => {
      cancel(get().goals.find((x) => x.id === id)?.notifId).catch(() => {});
      set((s) => ({ goals: s.goals.filter((x) => x.id !== id) }));
    },
  }),
});
