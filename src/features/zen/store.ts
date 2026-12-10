import { addDays, dayKey } from '@/features/manifest/time';
import { dropSeedStep, persisted, uid } from '@/lib/store';

export const KINDS = ['Morning', 'Sleep', 'Breathing', 'Focus'] as const;
export type Kind = (typeof KINDS)[number];

export type ZenFile = {
  /** Local file on the phone, never uploaded. Null for the seeded samples. */
  uri: string | null;
  name: string;
  /** Bytes, when known. */
  size: number;
  /** Where it came from, e.g. 'Downloads folder'. */
  place: string;
};

export type ZenSession = { id: string; name: string; kind: Kind; secs: number; fade: boolean; file: ZenFile };

/** Listening counts toward the streak after this many seconds a day. */
export const STREAK_SECS = 5 * 60;

type ZenData = {
  sessions: ZenSession[];
  /** day -> seconds listened. */
  log: Record<string, number>;
  goalMin: number;
  reminder: string;
};
type ZenActions = {
  save: (s: Omit<ZenSession, 'id'> & { id?: string }) => string;
  remove: (id: string) => void;
  listen: (day: string, secs: number) => void;
  cycleGoal: () => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    zen: ZenData;
  }
}

const sample = (name: string): ZenFile => ({ uri: null, name, size: 0, place: 'Downloads folder' });

/** A fresh install: no sessions, a 10 minute goal, a 6:30 am reminder. */
export const empty = (): ZenData => ({ sessions: [], log: {}, goalMin: 10, reminder: '6:30 am' });

/** Four sample sessions and nine days of listening from the Meditate artboards. */
export const seed = (): ZenData => {
  const today = new Date();
  return {
    sessions: [
      { id: 'z1', name: 'Morning calm', kind: 'Morning', secs: 724, fade: true, file: { ...sample('morning-calm.mp3'), size: 11 * 1024 * 1024 } },
      { id: 'z2', name: 'Sleep body scan', kind: 'Sleep', secs: 1200, fade: true, file: sample('body-scan.m4a') },
      { id: 'z3', name: 'Box breathing', kind: 'Breathing', secs: 300, fade: true, file: sample('box-breath.mp3') },
      { id: 'z4', name: 'Before a big day', kind: 'Focus', secs: 480, fade: true, file: sample('focus.mp3') },
    ],
    log: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [dayKey(addDays(today, -(i + 1))), 600 + ((i * 97) % 300)])),
    goalMin: 10,
    reminder: '6:30 am',
  };
};

export const useZen = persisted('zen', {
  version: 2,
  empty,
  seed,
  // The v1 seed keyed the listening log by day from install.
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): ZenActions => ({
    save: (s) => {
      const id = s.id ?? uid();
      set((st) => ({
        sessions: st.sessions.some((x) => x.id === id) ? st.sessions.map((x) => (x.id === id ? { ...s, id } : x)) : [...st.sessions, { ...s, id }],
      }));
      return id;
    },
    remove: (id) => set((st) => ({ sessions: st.sessions.filter((x) => x.id !== id) })),
    listen: (day, secs) => set((st) => ({ log: { ...st.log, [day]: (st.log[day] ?? 0) + secs } })),
    cycleGoal: () => set((st) => ({ goalMin: st.goalMin >= 30 ? 5 : st.goalMin + 5 })),
  }),
});

export const counts = (log: Record<string, number>, day: string) => (log[day] ?? 0) >= STREAK_SECS;

/** Consecutive days with 5+ minutes, counting today once it qualifies. */
export function zenStreak(log: Record<string, number>, now = new Date()): number {
  let d = counts(log, dayKey(now)) ? now : addDays(now, -1);
  let n = 0;
  while (counts(log, dayKey(d))) {
    n += 1;
    d = addDays(d, -1);
  }
  return n;
}

/** '12 min' from seconds. */
export const minutesLabel = (secs: number) => `${Math.max(1, Math.round(secs / 60))} min`;

/** '11 MB' from bytes. */
export function sizeLabel(bytes: number): string {
  if (!bytes) return '';
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
