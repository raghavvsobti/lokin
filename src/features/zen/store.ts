import type { MediaRef } from '@/lib/media';
import { create, purgeTombstones, remove, touch, unremove } from '@/lib/record';
import { dropSeedStep, persisted, type Migration } from '@/lib/store';
import { addDays, dayKey, now, type Day, type Min, type Ms } from '@/lib/time';
import { addSecs, creditSplit, type GoalChange, type Kind, type ZenLog, type ZenSession } from './logic';

export * from './logic';

export type ZenData = {
  sessions: ZenSession[];
  log: ZenLog[];
  /** The goal before any change. Changes go in `goalHistory` and apply from the day after. */
  baseGoalMin: number;
  goalHistory: GoalChange[];
  /** Daily reminder time, or null when off. */
  reminderMin: Min | null;
  lastPlayedId: string | null;
};

export type SessionInput = Pick<ZenSession, 'name' | 'kind' | 'secs' | 'fade' | 'origin' | 'bytes'> & Partial<Pick<ZenSession, 'loop' | 'media'>>;

type ZenActions = {
  addSession: (s: SessionInput) => string;
  editSession: (id: string, patch: Partial<Pick<ZenSession, 'name' | 'kind' | 'secs' | 'fade' | 'loop' | 'media' | 'origin' | 'bytes' | 'missing'>>) => void;
  removeSession: (id: string) => void;
  restoreSession: (id: string) => void;
  /** Drops the row for good. The caller removes the file. */
  finalizeSession: (id: string) => void;
  /** Sets the goal. It applies from tomorrow, so past lit days stay lit. */
  setGoal: (goalMin: number, today?: Day) => void;
  /** Adds listened seconds to a day. A day holds at most 24 hours. */
  listen: (day: Day, secs: number) => void;
  /** Credits seconds that ended at `endMs`, split at midnight. */
  credit: (endMs: Ms, secs: number) => void;
  setReminder: (min: Min | null) => void;
  played: (id: string, at?: Ms) => void;
  setSessionMedia: (id: string, patch: Partial<Pick<ZenSession, 'media' | 'legacyUri' | 'missing'>>) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    zen: ZenData;
  }
}

/** A fresh install: no sessions, a 10 minute goal, no reminder. */
export const empty = (): ZenData => ({ sessions: [], log: [], baseGoalMin: 10, goalHistory: [], reminderMin: null, lastPlayedId: null });

const sid = (slug: string) => `seed:zen:${slug}`;

/** Four sample sessions and nine days of listening from the Meditate artboards. Demo only, no sound. */
export const seed = (at: Ms = now()): ZenData => {
  const today = dayKey(at);
  const base = { createdAt: at, updatedAt: at, deletedAt: null };
  const s = (slug: string, name: string, kind: Kind, secs: number, origin: string, bytes: number): ZenSession => ({
    id: sid(slug), name, kind, secs, fade: true, loop: false, media: null, legacyUri: null, missing: false, origin, bytes, lastPlayedAt: null, sample: true, ...base,
  });
  return {
    sessions: [
      s('z1', 'Morning calm', 'Morning', 724, 'morning-calm.mp3', 11 * 1024 * 1024),
      s('z2', 'Sleep body scan', 'Sleep', 1200, 'body-scan.m4a', 0),
      s('z3', 'Box breathing', 'Breathing', 300, 'box-breath.mp3', 0),
      s('z4', 'Before a big day', 'Focus', 480, 'focus.mp3', 0),
    ],
    log: Array.from({ length: 9 }, (_, i) => {
      const day = addDays(today, -(i + 1));
      return { id: day, day, secs: 600 + ((i * 97) % 300), ...base };
    }),
    baseGoalMin: 10,
    goalHistory: [],
    reminderMin: 6 * 60 + 30,
    lastPlayedId: null,
  };
};

/* ---------- v1 (apk-141bb7b) ---------- */

type V1Session = { id: string; name: string; kind: string; secs: number; fade: boolean; file: { uri: string | null; name: string; size: number; place: string } };
type V1 = { sessions: V1Session[]; log: Record<string, number>; goalMin: number; reminder: string };

const v1Seed = (at: Ms): V1 => {
  const today = dayKey(at);
  const sample = (name: string) => ({ uri: null, name, size: 0, place: 'Downloads folder' });
  return {
    sessions: [
      { id: 'z1', name: 'Morning calm', kind: 'Morning', secs: 724, fade: true, file: { ...sample('morning-calm.mp3'), size: 11 * 1024 * 1024 } },
      { id: 'z2', name: 'Sleep body scan', kind: 'Sleep', secs: 1200, fade: true, file: sample('body-scan.m4a') },
      { id: 'z3', name: 'Box breathing', kind: 'Breathing', secs: 300, fade: true, file: sample('box-breath.mp3') },
      { id: 'z4', name: 'Before a big day', kind: 'Focus', secs: 480, fade: true, file: sample('focus.mp3') },
    ],
    log: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [addDays(today, -(i + 1)), 600 + ((i * 97) % 300)])),
    goalMin: 10,
    reminder: '6:30 am',
  };
};

const isV1 = (o: Record<string, unknown>): boolean => !Array.isArray(o.log) && typeof o.log === 'object' && o.log !== null;

/** A run of nine consecutive days with the v1 sample amounts. */
function looksSeeded(log: Record<string, number>): boolean {
  const days = Object.keys(log).sort();
  return days.length === 9 && days.every((d, i) => (i === 0 || addDays(days[i - 1], 1) === d) && log[d] >= 600 && log[d] < 900);
}

export const toV2: Migration = (old, ctx) => {
  if (!isV1(old)) return dropSeedStep(() => seed(ctx.now) as never, empty as never, ['createdAt', 'updatedAt', 'day'])(old, ctx);
  const raw = old as unknown as V1;
  const kept = dropSeedStep(() => v1Seed(ctx.now) as never, (() => ({ sessions: [], log: {}, goalMin: 10, reminder: '6:30 am' })) as never)(old, ctx) as unknown as V1;
  const at = ctx.now;
  const base = { createdAt: at, updatedAt: at, deletedAt: null };
  const sessions = kept.sessions.map((s) => ({
    id: s.id, name: s.name, kind: s.kind, secs: s.secs, fade: s.fade, loop: false, media: null, legacyUri: s.file.uri, missing: false,
    origin: s.file.name, bytes: s.file.size, lastPlayedAt: null, sample: s.file.uri === null, ...base,
  }));
  const log = sessions.length === 0 && looksSeeded(raw.log ?? {}) ? {} : (raw.log ?? {});
  const goal = Number.isFinite(raw.goalMin) ? raw.goalMin : 10;
  // v1 lit a day at 5 minutes whatever the goal said. Past days keep that rule and the shown goal starts tomorrow.
  const goalHistory = goal === 5 ? [] : [{ from: addDays(dayKey(at), 1), goalMin: goal }];
  return {
    sessions,
    log: Object.entries(log).map(([day, secs]) => ({ id: day, day, secs, ...base })),
    baseGoalMin: 5,
    goalHistory,
    reminderMin: null,
    lastPlayedId: null,
  } as never;
};

const mediaOf = (d: ZenData): MediaRef[] => d.sessions.map((s) => s.media).filter((m): m is MediaRef => m !== null);

export const useZen = persisted('zen', {
  version: 2,
  empty,
  seed,
  media: mediaOf,
  migrations: { 2: toV2 },
  actions: (set, get): ZenActions => {
    const bump = (log: ZenLog[], day: Day, secs: number): ZenLog[] => {
      const row = log.find((l) => l.id === day);
      if (!row) return [...log, create<ZenLog>({ id: day, day, secs: addSecs(0, secs) })];
      return log.map((l) => (l.id === day ? touch(l, { secs: addSecs(l.secs, secs) }) : l));
    };
    return {
      addSession: (s) => {
        const row = create<ZenSession>({
          name: s.name.trim(), kind: s.kind, secs: s.secs, fade: s.fade, loop: s.loop ?? false, media: s.media ?? null, legacyUri: null,
          missing: false, origin: s.origin, bytes: s.bytes, lastPlayedAt: null, sample: false,
        });
        set((d) => ({ sessions: [...d.sessions, row] }));
        return row.id;
      },
      editSession: (id, patch) => set((d) => ({ sessions: d.sessions.map((s) => (s.id === id ? touch(s, patch) : s)) })),
      removeSession: (id) => set((d) => ({ sessions: purgeTombstones(d.sessions.map((s) => (s.id === id ? remove(s) : s)), now()) })),
      restoreSession: (id) => set((d) => ({ sessions: d.sessions.map((s) => (s.id === id ? unremove(s) : s)) })),
      finalizeSession: (id) => set((d) => ({ sessions: d.sessions.filter((s) => s.id !== id), lastPlayedId: d.lastPlayedId === id ? null : d.lastPlayedId })),
      setGoal: (goalMin, today = dayKey()) => {
        const from = addDays(today, 1);
        set((d) => ({ goalHistory: [...d.goalHistory.filter((h) => h.from !== from), { from, goalMin }].sort((a, b) => (a.from < b.from ? -1 : 1)) }));
      },
      listen: (day, secs) => set((d) => ({ log: bump(d.log, day, secs) })),
      credit: (endMs, secs) => {
        for (const part of creditSplit(endMs, secs)) set((d) => ({ log: bump(d.log, part.day, part.secs) }));
      },
      setReminder: (reminderMin) => set({ reminderMin }),
      played: (id, at = now()) => set({ lastPlayedId: id, sessions: get().sessions.map((s) => (s.id === id ? touch(s, { lastPlayedAt: at }, at) : s)) }),
      setSessionMedia: (id, patch) => set((d) => ({ sessions: d.sessions.map((s) => (s.id === id ? touch(s, patch) : s)) })),
    };
  },
});
