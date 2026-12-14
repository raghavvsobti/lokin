import { create, live, remove as drop, touch, type BaseRecord } from '@/lib/record';
import { persisted } from '@/lib/store';
import { addDays, dayKey, now, type Day, type Ms } from '@/lib/time';

/** A letter to future you. Sealed until `openOn`: the app does not show its words before then. */
export type Capsule = BaseRecord & { text: string; writtenOn: Day; openOn: Day; openedAt: Ms | null };
export type CapsuleData = { capsules: Capsule[] };

declare module '@/lib/store' {
  interface StoreDataMap {
    capsule: CapsuleData;
  }
}

export const empty = (): CapsuleData => ({ capsules: [] });

/** Sample: one you can open today, one still sealed. */
export const seed = (at: Ms): CapsuleData => {
  const today = dayKey(at);
  return { capsules: [
    create<Capsule>({ id: 'seed:capsule:a', text: 'Hey. By now the gym habit is either a thing or a memory. If it is a thing, I am proud of you. If not, start again on Monday. Also call Nani.', writtenOn: addDays(today, -92), openOn: addDays(today, -1), openedAt: null }, at),
    create<Capsule>({ id: 'seed:capsule:b', text: 'One year from now I hope you finally took that trip. Check the vision board.', writtenOn: addDays(today, -20), openOn: addDays(today, 345), openedAt: null }, at),
  ] };
};

export const useCapsule = persisted('capsule', {
  version: 2,
  empty,
  seed,
  actions: (set) => ({
    seal: (text: string, openOn: Day): string => {
      const row = create<Capsule>({ text: text.trim().slice(0, 4000), writtenOn: dayKey(), openOn, openedAt: null });
      set((s) => ({ capsules: [...s.capsules, row] }));
      return row.id;
    },
    open: (id: string) => set((s) => ({ capsules: s.capsules.map((c) => (c.id === id && c.openedAt === null && c.openOn <= dayKey() ? touch(c, { openedAt: now() }) : c)) })),
    remove: (id: string) => set((s) => ({ capsules: s.capsules.map((c) => (c.id === id ? drop(c) : c)) })),
  }),
});

export const liveCapsules = (d: CapsuleData): Capsule[] => live(d.capsules);
