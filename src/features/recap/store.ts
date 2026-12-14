import { newId, seedId } from '@/lib/id';
import { dropSeedStep, persisted } from '@/lib/store';
import { now, type Day, type Min, type Ms } from '@/lib/time';
import { touch, type BaseRecord } from '@/lib/record';
import type { Computed } from './compute';
import type { Period } from './windows';

export type RecapSnapshot = BaseRecord & Computed & {
  period: Period;
  startDay: Day;
  endDay: Day;
  scheduledFor: Ms;
  deliveredAt: Ms | null;
  seenAt: Ms | null;
  interstitialShownAt: Ms | null;
  /** Line keys already turned into tasks: key -> task id. */
  plans: Record<string, string>;
};
export type RecapPrefs = { weeklyMin: Min; monthlyMin: Min; hideNamesInCopy: boolean | null };
/** `firstRunAt` is boot bookkeeping (no recap for days before install). It is a local key, so it never counts as user data. */
export type RecapData = { snapshots: RecapSnapshot[]; prefs: RecapPrefs; firstRunAt: Ms | null };

declare module '@/lib/store' {
  interface StoreDataMap { recap: RecapData }
}

export const DEFAULT_PREFS: RecapPrefs = { weeklyMin: 1200, monthlyMin: 540, hideNamesInCopy: null };
export const empty = (): RecapData => ({ snapshots: [], prefs: { ...DEFAULT_PREFS }, firstRunAt: null });

/** v3 to v4: `prefs.firstRunAt` moves to the top-level local key `firstRunAt`. */
export function migrateRecapV4(old: Record<string, unknown>): Record<string, unknown> {
  const prefs = { ...((old.prefs ?? {}) as Record<string, unknown>) };
  const firstRunAt = typeof prefs.firstRunAt === 'number' ? prefs.firstRunAt : typeof old.firstRunAt === 'number' ? old.firstRunAt : null;
  delete prefs.firstRunAt;
  return { ...old, prefs: { ...DEFAULT_PREFS, ...prefs }, firstRunAt };
}
/** The artboard's week recap, so day one looks like the design. Later recaps are computed from the user's own data. */
export const seed = (at: Ms = 0): RecapData => ({
  prefs: { ...DEFAULT_PREFS },
  firstRunAt: null,
  snapshots: [{
    id: seedId('recap', 'week'), createdAt: at, updatedAt: at, deletedAt: null,
    period: 'Week', startDay: '2026-11-30' as Day, endDay: '2026-12-06' as Day, scheduledFor: at, deliveredAt: at, seenAt: null, interstitialShownAt: null, plans: {},
    kind: 'full', title: 'The recap', range: '30 Nov to 6 Dec', big: 'Best week this month. You ate.', sub: '24 day streak. Gym 5 times.',
    tiles: [{ n: '91%', t: 'habits' }, { n: '7h 5m', t: 'sleep' }, { n: '2.1 L', t: 'water' }],
    wins: [{ key: 'win:habits', t: '91% of habits done', s: '32 of 35 ticks this week' }, { key: 'win:gym', t: 'Gym 5 times', s: 'Showing up counts' }, { key: 'win:sleep', t: 'Slept well', s: 'Average 7h 5m a night' }],
    moves: [{ key: 'habits', t: 'Habits', n: '91%', s: 'Up 6 points on last week', tone: 'good' }, { key: 'sleep', t: 'Sleep', n: '7h 5m', s: 'Up 25m on last week', tone: 'good' }, { key: 'water', t: 'Water', n: '2.1 L a day', s: 'Down 0.2 L on last week', tone: 'bad' }, { key: 'gym', t: 'Gym', n: '5 days', s: 'Up 2 days on last week', tone: 'good' }],
    action: { label: 'Log tonight\'s sleep', to: 'Body' },
    care: [{ key: 'sleep', t: 'Sleep dipped Friday', s: '5h 40m. Screens after 11 pm' }, { key: 'food', t: 'Ate out 4 times', s: 'Up from 2 last week' }, { key: 'call', t: 'Asha is waiting', s: 'No call in 21 days' }],
    focus: [{ key: 'lights', t: 'Lights out by 11 pm', s: 'Phone charges outside the room' }, { key: 'call', t: 'Call Asha by Wednesday', s: 'Takes 10 minutes' }, { key: 'cook', t: 'Cook 2 dinners at home', s: 'Plan them tonight' }],
    ping: { title: 'Your week just dropped', body: 'Best week this month. 24 day streak. See what to fix and what to focus on.' },
  }],
});

export const snapshotKey = (s: Pick<RecapSnapshot, 'period' | 'endDay'>) => `${s.period === 'Week' ? 'week' : 'month'}:${s.endDay}`;

type Actions = {
  add: (c: Computed, w: { period: Period; startDay: Day; endDay: Day }, scheduledFor: Ms, at: Ms) => RecapSnapshot | null;
  markSeen: (id: string, at: Ms) => void;
  interstitialShown: (id: string, at: Ms) => void;
  setPlan: (id: string, lineKey: string, taskId: string | null) => void;
  setWeeklyMin: (m: Min) => void;
  setMonthlyMin: (m: Min) => void;
  setHideNames: (v: boolean) => void;
  setFirstRun: (at: Ms) => void;
  prune: () => void;
};

export const useRecap = persisted('recap', {
  version: 4,
  empty,
  seed,
  local: ['firstRunAt'],
  migrations: { 2: dropSeedStep(() => seed(now()), empty, ['createdAt', 'updatedAt', 'scheduledFor', 'deliveredAt']), 3: (old) => (Array.isArray((old as { snapshots?: unknown }).snapshots) ? old : empty()) as never, 4: (old) => migrateRecapV4(old) as never },
  actions: (set, get): Actions => ({
    add: (c, w, scheduledFor, at) => {
      if (get().snapshots.some((s) => s.period === w.period && s.endDay === w.endDay && s.deletedAt === null)) return null;
      const snap: RecapSnapshot = { id: newId(), createdAt: at, updatedAt: at, deletedAt: null, ...c, ...w, scheduledFor, deliveredAt: at, seenAt: null, interstitialShownAt: null, plans: {} };
      set((d) => ({ snapshots: [snap, ...d.snapshots] }));
      return snap;
    },
    markSeen: (id, at) => set((d) => ({ snapshots: d.snapshots.map((s) => (s.id === id && s.seenAt === null ? touch(s, { seenAt: at }) : s)) })),
    interstitialShown: (id, at) => set((d) => ({ snapshots: d.snapshots.map((s) => (s.id === id ? touch(s, { interstitialShownAt: at }) : s)) })),
    setPlan: (id, lineKey, taskId) => set((d) => ({
      snapshots: d.snapshots.map((s) => {
        if (s.id !== id) return s;
        const plans = { ...s.plans };
        if (taskId) plans[lineKey] = taskId; else delete plans[lineKey];
        return touch(s, { plans });
      }),
    })),
    setWeeklyMin: (m) => set((d) => ({ prefs: { ...d.prefs, weeklyMin: m } })),
    setMonthlyMin: (m) => set((d) => ({ prefs: { ...d.prefs, monthlyMin: m } })),
    setHideNames: (v) => set((d) => ({ prefs: { ...d.prefs, hideNamesInCopy: v } })),
    setFirstRun: (at) => set((d) => ({ firstRunAt: d.firstRunAt ?? at })),
    prune: () => set((d) => {
      const keep = (p: Period, n: number) => d.snapshots.filter((s) => s.period === p).sort((a, b) => b.endDay.localeCompare(a.endDay)).slice(0, n).map((s) => s.id);
      const ids = new Set([...keep('Week', 26), ...keep('Month', 12)]);
      return { snapshots: d.snapshots.filter((s) => ids.has(s.id)) };
    }),
  }),
});

export const latest = (snaps: readonly RecapSnapshot[], period?: Period): RecapSnapshot | undefined =>
  [...snaps].filter((s) => s.deletedAt === null && (!period || s.period === period)).sort((a, b) => b.endDay.localeCompare(a.endDay) || b.createdAt - a.createdAt)[0];
