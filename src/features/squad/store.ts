import { dropSeedStep, persisted, uid } from '@/lib/store';

export type Rel = 'Friend' | 'Family' | 'Relative' | 'Work';
export const RELS: readonly Rel[] = ['Friend', 'Family', 'Relative', 'Work'];

/** A day in the year. `m` is 0-based like JavaScript dates (0 = January). */
export type DayMonth = { d: number; m: number };

export type Person = {
  id: string;
  name: string;
  /** Short line under the name on Person, e.g. "Bestie since college". */
  note?: string;
  rel: Rel;
  /** Local image uri from the photo picker. */
  photo?: string;
  phone?: string;
  birthday?: DayMonth;
  /** Their city, for the 12 am wish. */
  city?: string;
  anniversary?: DayMonth;
  /** Keep-in-touch gap in days. Null means no reminder. */
  every: number | null;
  /** ISO time of the last call. */
  lastSpoke?: string;
  ideas?: string;
  lastGift?: string;
  sizes?: string;
  /** They share their live location with you. */
  sharing?: boolean;
  /** Drafted birthday wish. */
  wish?: string;
  /** Scheduled notification ids for this person's birthday wish. */
  notifIds?: string[];
};

export type ShareSpan = '15 min' | '1 hour' | '8 hours';
export const SPANS: readonly ShareSpan[] = ['15 min', '1 hour', '8 hours'];
export const SPAN_MS: Record<ShareSpan, number> = { '15 min': 15 * 60e3, '1 hour': 60 * 60e3, '8 hours': 8 * 60 * 60e3 };

type Share = { on: boolean; span: ShareSpan; until: number | null };

type SquadData = {
  people: Person[];
  share: Share;
};
type SquadActions = {
  add: (p: Omit<Person, 'id'>) => string;
  update: (id: string, patch: Partial<Person>) => void;
  remove: (id: string) => void;
  /** "We spoke": resets the last-spoke date to now. */
  spoke: (id: string) => void;
  setSpan: (span: ShareSpan) => void;
  startShare: () => void;
  stopShare: () => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    squad: SquadData;
  }
}

const DAY = 864e5;

/** A fresh install: nobody added, sharing off. */
export const empty = (): SquadData => ({ people: [], share: { on: false, span: '1 hour', until: null } });

/** First-run seed, from the Squad artboards. Rohan's birthday is always tomorrow on day one, so the hero reads like the design. */
export const seed = (): SquadData => {
  const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
  const tomorrow = new Date(Date.now() + DAY);
  return {
    people: [
      { id: 'rohan', name: 'Rohan Mehta', rel: 'Friend', birthday: { d: tomorrow.getDate(), m: tomorrow.getMonth() }, city: 'Dubai', every: null, wish: 'Happy birthday, Rohan. Have a great year. Dinner is on me this weekend.' },
      { id: 'asha', name: 'Asha', note: 'Bestie since college', rel: 'Friend', birthday: { d: 3, m: 2 }, anniversary: { d: 18, m: 10 }, every: 14, lastSpoke: ago(21), ideas: 'Pottery class', lastGift: 'Blue scarf', sizes: 'M, shoe 38', sharing: true },
      { id: 'nani', name: 'Nani', rel: 'Family', every: 3, lastSpoke: ago(2) },
      { id: 'kabir', name: 'Kabir', rel: 'Friend', every: 30, lastSpoke: ago(21) },
      { id: 'papa', name: 'Papa', rel: 'Family', every: null, sharing: true },
    ],
    share: { on: true, span: '1 hour', until: Date.now() + SPAN_MS['1 hour'] },
  };
};

export const useSquad = persisted('squad', {
  version: 2,
  empty,
  seed,
  // The v1 seed used times relative to install day (last spoke, birthday tomorrow, sharing until).
  migrations: { 2: dropSeedStep(seed, empty, ['lastSpoke', 'birthday', 'until']) },
  actions: (set): SquadActions => ({
    add: (p) => {
      const id = uid();
      set((s) => ({ people: [...s.people, { ...p, id }] }));
      return id;
    },
    update: (id, patch) => set((s) => ({ people: s.people.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),
    remove: (id) => set((s) => ({ people: s.people.filter((p) => p.id !== id) })),
    spoke: (id) => set((s) => ({ people: s.people.map((p) => (p.id === id ? { ...p, lastSpoke: new Date().toISOString() } : p)) })),
    setSpan: (span) => set((s) => ({ share: { ...s.share, span, until: s.share.on ? Date.now() + SPAN_MS[span] : null } })),
    startShare: () => set((s) => ({ share: { ...s.share, on: true, until: Date.now() + SPAN_MS[s.share.span] } })),
    stopShare: () => set((s) => ({ share: { ...s.share, on: false, until: null } })),
  }),
});

export const usePerson = (id: string | undefined) => useSquad((s) => s.people.find((p) => p.id === id));
