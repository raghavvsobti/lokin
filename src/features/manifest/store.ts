import { dropSeedStep, persisted, uid } from '@/lib/store';
import type { ArtKey } from './art';
import { addDays, dayKey, minutesOf, sortTimes } from './time';

/** What a session asks for: read the text, play the recording, or both. */
export type Mode = 'Read' | 'Listen' | 'Both';
export const MODES: readonly Mode[] = ['Read', 'Listen', 'Both'];

export type Recording = {
  /** Local file on the phone. Null for the seeded sample. */
  uri: string | null;
  name: string;
  secs: number;
};

export type Manifestation = {
  id: string;
  /** Short name for lists, e.g. 'Run 10 km'. */
  title: string;
  /** The full statement, starting with 'I am'. */
  text: string;
  mode: Mode;
  /** Reminder times like '6:30 am'. Every one must be done for the flame. */
  times: string[];
  recording: Recording | null;
  /** Day it started, 'YYYY-MM-DD'. */
  since: string;
  /** Scheduled notification ids, one per time. */
  notifs: string[];
  scheduled: boolean;
};

export const AREAS = ['Body', 'Travel', 'Home', 'Work'] as const;
export type Area = (typeof AREAS)[number];

export type Picture = {
  id: string;
  title: string;
  area: Area;
  /** Photo from the phone. Seeded pictures use a drawing instead. */
  uri?: string;
  art?: ArtKey;
  bg: string;
  /** Taller tile in the board. */
  tall: boolean;
  /** Manifestations this picture belongs to. */
  for: string[];
};

export type CameTrue = { id: string; title: string; sub: string; when: string; to?: string };

export type Mark = { read: boolean; heard: boolean; done: boolean };
const EMPTY: Mark = { read: false, heard: false, done: false };

type ManifestData = {
  items: Manifestation[];
  pictures: Picture[];
  cameTrue: CameTrue[];
  /** day -> session key -> progress. */
  marks: Record<string, Record<string, Mark>>;
  /** Days on which every session was done. */
  lit: string[];
};
type ManifestActions = {
  setMark: (day: string, key: string, patch: Partial<Mark>) => void;
  /** Marks a session done. Returns true when that lights the day. */
  complete: (day: string, key: string) => boolean;
  save: (m: Manifestation) => void;
  setNotifs: (id: string, notifs: string[]) => void;
  remove: (id: string) => void;
  addPictures: (p: Omit<Picture, 'id'>[]) => void;
  removePicture: (id: string) => void;
};
type State = ManifestData & ManifestActions;

declare module '@/lib/store' {
  interface StoreDataMap {
    manifest: ManifestData;
  }
}

/* ---------- pure helpers ---------- */

export const sessionKey = (id: string, time: string) => `${id}@${time}`;

export type Session = { m: Manifestation; time: string; key: string; index: number; count: number };

/** Every session of a day, earliest first. */
export function sessionsOf(items: readonly Manifestation[]): Session[] {
  const out: Session[] = [];
  for (const m of items) {
    const ts = sortTimes(m.times);
    ts.forEach((time, index) => out.push({ m, time, key: sessionKey(m.id, time), index, count: ts.length }));
  }
  return out.sort((a, b) => minutesOf(a.time) - minutesOf(b.time));
}

export function markOf(marks: State['marks'], day: string, key: string): Mark {
  return marks[day]?.[key] ?? EMPTY;
}

/** Whether a session's mode is met: read toggle, recording played to the end, or both. */
export function modeMet(mode: Mode, mk: Mark): boolean {
  if (mode === 'Read') return mk.read;
  if (mode === 'Listen') return mk.heard;
  return mk.read && mk.heard;
}

/** The day is lit only when every session is done. */
export function dayComplete(items: readonly Manifestation[], marks: State['marks'], day: string): boolean {
  const all = sessionsOf(items);
  return all.length > 0 && all.every((s) => markOf(marks, day, s.key).done);
}

/** Consecutive fully done days, counting today when it is already lit. */
export function streakOf(lit: readonly string[], today = new Date()): number {
  const set = new Set(lit);
  let d = set.has(dayKey(today)) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(dayKey(d))) {
    n += 1;
    d = addDays(d, -1);
  }
  return n;
}

export type Slot = { time: string; done: boolean };

/** One tile per reminder time of the day. A slot is done when all its sessions are. */
export function slotsOf(items: readonly Manifestation[], marks: State['marks'], day: string): Slot[] {
  const by = new Map<string, boolean>();
  for (const s of sessionsOf(items)) {
    const d = markOf(marks, day, s.key).done;
    by.set(s.time, (by.get(s.time) ?? true) && d);
  }
  return [...by.entries()].map(([time, done]) => ({ time, done }));
}

export function nextPending(items: readonly Manifestation[], marks: State['marks'], day: string): Session | undefined {
  return sessionsOf(items).find((s) => !markOf(marks, day, s.key).done);
}

/** '3 times a day. Text and recording' */
export function describe(m: Manifestation, part: (t: string) => string): string {
  const n = m.times.length;
  const often = n === 0 ? 'No reminders' : n === 1 ? `${part(m.times[0])} only` : n === 2 ? 'Twice a day' : `${n} times a day`;
  const what = m.mode === 'Read' ? 'Text' : m.mode === 'Listen' ? 'Recording' : 'Text and recording';
  return `${often}. ${what}`;
}

/** 'strong, calm and ready ...' -> 'Strong, calm and ready ...' as a list title. */
export function titleFrom(body: string): string {
  const s = body.trim().replace(/[.!]+$/, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ---------- seed ---------- */

const done: Mark = { read: true, heard: true, done: true };

/** A fresh install: nothing to manifest yet. */
export const empty = (): ManifestData => ({ items: [], pictures: [], cameTrue: [], marks: {}, lit: [] });

/** Sample manifestations, vision board, wins and a 12 day streak from the Manifest artboards. */
export const seed = (): ManifestData => {
  const today = new Date();
  const since = (days: number) => dayKey(addDays(today, -(days - 1)));
  const T = dayKey(today);
  return {
    items: [
      { id: 'run', title: 'Run 10 km', text: 'I am strong, calm and ready for my 10 km run.', mode: 'Both', times: ['6:30 am', '1:00 pm', '10:00 pm'], recording: { uri: null, name: 'run-10k.m4a', secs: 72 }, since: since(64), notifs: [], scheduled: false },
      { id: 'home', title: 'Home with a balcony', text: 'I am at home in my bright flat with a balcony.', mode: 'Read', times: ['6:30 am'], recording: null, since: since(342), notifs: [], scheduled: false },
      { id: 'japan', title: 'See Japan in spring', text: 'I am walking under the cherry blossoms in Kyoto.', mode: 'Listen', times: ['10:00 pm'], recording: { uri: null, name: 'japan-spring.m4a', secs: 64 }, since: since(281), notifs: [], scheduled: false },
    ],
    pictures: [
      { id: 'p1', title: 'See Japan in spring', area: 'Travel', art: 'mountain', bg: '#ffd6e7', tall: true, for: ['japan', 'run'] },
      { id: 'p2', title: 'Run 10 km', area: 'Body', art: 'shoe', bg: '#e2f0e8', tall: false, for: ['run'] },
      { id: 'p3', title: 'Home with a balcony', area: 'Home', art: 'house', bg: '#fff1bd', tall: false, for: ['home', 'run'] },
      { id: 'p4', title: 'Lead my own team', area: 'Work', art: 'laptop', bg: '#dfeefa', tall: true, for: [] },
      { id: 'p5', title: 'Family trip every year', area: 'Travel', art: 'family', bg: '#ffe7d6', tall: false, for: [] },
      { id: 'p6', title: 'A garden that grows', area: 'Home', art: 'plant', bg: '#ddf1e6', tall: false, for: [] },
    ],
    cameTrue: [
      { id: 'c1', title: 'Promotion at work', sub: 'Manifested for 7 months', when: '3 Aug' },
      { id: 'c2', title: 'Bought my first car', sub: 'Manifested for 1 year', when: 'Mar 2024', to: 'CarCheck' },
    ],
    marks: {
      [T]: {
        [sessionKey('run', '6:30 am')]: done,
        [sessionKey('home', '6:30 am')]: { read: true, heard: false, done: true },
        [sessionKey('run', '1:00 pm')]: done,
        [sessionKey('japan', '10:00 pm')]: { read: false, heard: true, done: true },
      },
    },
    lit: Array.from({ length: 12 }, (_, i) => dayKey(addDays(today, -(i + 1)))),
  };
};

export const useManifest = persisted('manifest', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set, get): ManifestActions => ({
    setMark: (day, key, patch) =>
      set((s) => ({ marks: { ...s.marks, [day]: { ...s.marks[day], [key]: { ...markOf(s.marks, day, key), ...patch } } } })),

    complete: (day, key) => {
      get().setMark(day, key, { done: true });
      const s = get();
      const lights = dayComplete(s.items, s.marks, day);
      if (lights && !s.lit.includes(day)) set({ lit: [...s.lit, day] });
      return lights;
    },

    save: (m) =>
      set((s) => ({ items: s.items.some((x) => x.id === m.id) ? s.items.map((x) => (x.id === m.id ? m : x)) : [...s.items, m] })),

    setNotifs: (id, notifs) => set((s) => ({ items: s.items.map((x) => (x.id === id ? { ...x, notifs, scheduled: true } : x)) })),

    remove: (id) => set((s) => ({ items: s.items.filter((x) => x.id !== id), pictures: s.pictures.map((p) => ({ ...p, for: p.for.filter((f) => f !== id) })) })),

    addPictures: (ps) => set((s) => ({ pictures: [...s.pictures, ...ps.map((p) => ({ ...p, id: uid() }))] })),

    removePicture: (id) => set((s) => ({ pictures: s.pictures.filter((p) => p.id !== id) })),
    }),
  });
