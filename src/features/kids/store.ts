import { seedId, type Id } from '@/lib/id';
import { create, live, remove, touch, unremove, type BaseRecord } from '@/lib/record';
import { persisted } from '@/lib/store';
import { now as clockNow, type Ms } from '@/lib/time';

/** A day in the year. `m` is 0 based like JavaScript dates (0 = January). */
export type KidBirthday = { d: number; m: number; feb29?: 'feb28' | 'mar1' };

/** A kid profile inside the parent's account. No login, no location, no medicine tips. */
export type Kid = BaseRecord & {
  name: string;
  /** Used for the age line. */
  birthYear?: number;
  /** Day and month. A kid with a birthday shows on Squad and Calendar (Q-D20). */
  birthday?: KidBirthday;
  /** Whether this kid's decks show on Cards. */
  flashCards: boolean;
  /** Whether this kid's routine shows on Today. */
  routine: boolean;
  routineSteps: string[];
};

export type KidsData = { kids: Kid[] };

/** What a screen supplies to add a kid. */
export type KidInput = { name: string; birthYear?: number; birthday?: KidBirthday };

type KidsActions = {
  addKid: (input: KidInput) => Id;
  updateKid: (id: Id, patch: Partial<Omit<Kid, keyof BaseRecord>>) => void;
  /** Soft delete. The cards store drops the kid's decks when it sees the tombstone. */
  deleteKid: (id: Id) => void;
  /** Undo `deleteKid` inside the undo window. */
  restoreKid: (id: Id) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    kids: KidsData;
  }
}

/** A fresh install: no kids. */
export const empty = (): KidsData => ({ kids: [] });

/** Sample kid from the Kids artboard. */
export const seed = (at: Ms = clockNow()): KidsData => ({
  kids: [create<Kid>({ id: seedId('kids', 'mira'), name: 'Mira', flashCards: true, routine: true, routineSteps: ['Brush', 'Homework', 'Reading'] }, at)],
});

const patchOne = (list: Kid[], id: Id, fn: (k: Kid) => Kid): Kid[] => list.map((k) => (k.id === id ? fn(k) : k));

export const useKids = persisted('kids', {
  version: 2,
  empty,
  seed,
  actions: (set): KidsActions => ({
    addKid: (input) => {
      const kid = create<Kid>({
        name: input.name.trim(),
        ...(input.birthYear !== undefined ? { birthYear: input.birthYear } : {}),
        ...(input.birthday ? { birthday: input.birthday } : {}),
        flashCards: true,
        routine: true,
        routineSteps: [],
      });
      set((s) => ({ kids: [...s.kids, kid] }));
      return kid.id;
    },
    updateKid: (id, patch) => set((s) => ({ kids: patchOne(s.kids, id, (k) => touch(k, patch)) })),
    deleteKid: (id) => set((s) => ({ kids: patchOne(s.kids, id, (k) => remove(k)) })),
    restoreKid: (id) => set((s) => ({ kids: patchOne(s.kids, id, (k) => unremove(k)) })),
  }),
});

/** Live kids in the order they were added. */
export const liveKids = (s: Pick<KidsData, 'kids'>): Kid[] => live(s.kids);

/** One live kid by id. Undefined when missing or deleted. */
export const findKid = (s: Pick<KidsData, 'kids'>, id: string | undefined): Kid | undefined =>
  id ? s.kids.find((k) => k.id === id && k.deletedAt === null) : undefined;

/** Names for the switcher: a second kid with the same name reads "Name (2)" (SQUAD-Kids spec 13). */
export function switcherNames(kids: readonly Kid[]): string[] {
  const seen: Record<string, number> = {};
  return kids.map((k) => {
    const key = k.name.trim().toLowerCase();
    seen[key] = (seen[key] ?? 0) + 1;
    return seen[key] === 1 ? k.name : `${k.name} (${seen[key]})`;
  });
}
