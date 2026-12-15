import { create, touch, type BaseRecord } from '@/lib/record';
import { persisted } from '@/lib/store';
import { addDays, atMin, dayKey, now, type Day, type Ms } from '@/lib/time';

/** The three goals. `quit` counts clean days, `cut` has a weekly limit, `track` only notes. */
export type GoalKind = 'quit' | 'cut' | 'track';
export const GOALS: readonly GoalKind[] = ['quit', 'cut', 'track'];

/** The goal from `day` on. The newest change wins, so the goal on any past day can be worked out. */
export type GoalStep = { day: Day; kind: GoalKind };

/** One thing to keep a log of. `goal` is the goal now, `history` every change with its day. */
export type Tracker = BaseRecord & { name: string; icon: string; goal: GoalKind; history: GoalStep[]; weeklyLimit: number; archived: boolean; /** When it was archived. Clean days from before it still count for Spark. Older saves have none: `updatedAt` stands in. */ archivedAt?: Ms };
/** One entry. `at` is when it happened, `createdAt` when it was written down. */
export type Entry = BaseRecord & { trackerId: string; at: Ms };

export type PrivateData = { trackers: Tracker[]; entries: Entry[] };

export type TrackerDraft = { name: string; icon: string; goal: GoalKind; weeklyLimit: number };

export type PrivateActions = {
  /** Log one entry. Returns it so the caller can offer Undo. */
  add: (trackerId: string, at?: Ms) => Entry;
  remove: (id: string) => void;
  restore: (id: string) => void;
  addTracker: (d: TrackerDraft) => Tracker;
  /** Rename, change icon, goal or limit. A new goal applies from today. */
  editTracker: (id: string, d: Partial<TrackerDraft>) => void;
  archiveTracker: (id: string, archived: boolean) => void;
  /** Soft delete the tracker. Its entries stay in the data but are never read. */
  removeTracker: (id: string) => void;
  restoreTracker: (id: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    private: PrivateData;
  }
}

export const LIMIT_MIN = 1;
export const LIMIT_MAX = 14;
export const LIMIT_DEFAULT = 3;
export const NAME_MAX = 30;
export const DEFAULT_ID = 'private:default';
export const DEFAULT_NAME = 'Private log';

export const clampLimit = (n: number): number => Math.max(LIMIT_MIN, Math.min(LIMIT_MAX, Math.round(n)));
export const cleanName = (s: string): string => s.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);

const tracker = (id: string, at: Ms, o: Partial<Tracker> & Pick<Tracker, 'name' | 'icon' | 'goal'>, since: Day): Tracker => ({
  id, createdAt: at, updatedAt: at, deletedAt: null, weeklyLimit: LIMIT_DEFAULT, archived: false, history: [{ day: since, kind: o.goal }], ...o,
});

/** A fresh install: the one plain tracker, on Just track, nothing logged. */
export const empty = (): PrivateData => ({
  // Empty means empty: a fresh phone holds no tracker, so it still reads as unused. The list offers "Add a tracker".
  trackers: [],
  entries: [],
});

/** Sample: Private log on Quit with a 6 day streak, and Cigarettes on Cut down with a limit of 10 a week. */
export const seed = (at: Ms): PrivateData => {
  const today = dayKey(at);
  let n = 0;
  const entry = (trackerId: string, ago: number, h: number, m: number): Entry => ({
    id: `seed:private:e${++n}`, trackerId, createdAt: at, updatedAt: at, deletedAt: null, at: Math.min(atMin(addDays(today, -ago), h * 60 + m), at - 5 * 60_000),
  });
  const mine = [30, 24, 19, 15, 12, 9, 6].map((d, i) => entry(DEFAULT_ID, d, 21 + (i % 3), 10 * i % 60));
  const cigs = [[0, 9], [0, 13], [1, 9], [1, 12], [1, 18], [2, 10], [3, 9], [3, 14], [3, 19], [4, 11], [5, 9], [8, 10], [8, 15], [9, 9], [10, 12], [11, 18], [15, 10], [16, 14], [17, 9], [22, 11], [23, 15], [24, 10]]
    .map(([d, h]) => entry('seed:private:cig', d!, h!, 15));
  return {
    trackers: [
      tracker(DEFAULT_ID, at, { name: DEFAULT_NAME, icon: 'dot', goal: 'quit' }, addDays(today, -5)),
      tracker('seed:private:cig', at, { name: 'Cigarettes', icon: 'cigarette', goal: 'cut', weeklyLimit: 10 }, addDays(today, -30)),
    ],
    entries: [...mine, ...cigs],
  };
};

export const usePrivate = persisted('private', {
  version: 2,
  empty,
  seed,
  actions: (set): PrivateActions => {
    const patch = (id: string, f: (t: Tracker) => Partial<Omit<Tracker, keyof BaseRecord>>) =>
      set((s) => ({ trackers: s.trackers.map((t) => (t.id === id ? touch(t, f(t)) : t)) }));
    return {
      add: (trackerId, at = now()) => {
        const rec = create<Entry>({ trackerId, at }, now());
        set((s) => ({ entries: [...s.entries, rec] }));
        return rec;
      },
      remove: (id) => set((s) => ({ entries: s.entries.map((x) => (x.id === id ? { ...x, deletedAt: now(), updatedAt: now() } : x)) })),
      restore: (id) => set((s) => ({ entries: s.entries.map((x) => (x.id === id ? { ...x, deletedAt: null, updatedAt: now() } : x)) })),
      addTracker: (d) => {
        const rec = create<Tracker>({ name: cleanName(d.name), icon: d.icon, goal: d.goal, weeklyLimit: clampLimit(d.weeklyLimit), archived: false, history: [{ day: dayKey(), kind: d.goal }] }, now());
        set((s) => ({ trackers: [...s.trackers, rec] }));
        return rec;
      },
      editTracker: (id, d) => patch(id, (t) => {
        const out: Partial<Omit<Tracker, keyof BaseRecord>> = {};
        if (d.name !== undefined) out.name = cleanName(d.name) || t.name;
        if (d.icon !== undefined) out.icon = d.icon;
        if (d.weeklyLimit !== undefined) out.weeklyLimit = clampLimit(d.weeklyLimit);
        if (d.goal !== undefined && d.goal !== t.goal) {
          const today = dayKey();
          // A second change on the same day replaces the first: a day has one goal.
          out.goal = d.goal;
          out.history = [...t.history.filter((h) => h.day !== today), { day: today, kind: d.goal }];
        }
        return out;
      }),
      archiveTracker: (id, archived) => patch(id, (t) => ({ archived, archivedAt: archived ? (t.archived ? t.archivedAt : now()) : undefined })),
      removeTracker: (id) => set((s) => ({ trackers: s.trackers.map((t) => (t.id === id ? { ...t, deletedAt: now(), updatedAt: now() } : t)) })),
      restoreTracker: (id) => set((s) => ({ trackers: s.trackers.map((t) => (t.id === id ? { ...t, deletedAt: null, updatedAt: now() } : t)) })),
    };
  },
});
