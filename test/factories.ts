/**
 * Fixture builders. `factory` makes a `make<Record>(overrides)` function for one record type,
 * built on `create()` so ids and timestamps follow the app's rules. Fixtures never use artboard names.
 * Each group adds its record factories at the bottom of this file as its stores convert (step 1).
 */
import type { BaseRecord } from '../src/lib/record';
import { create } from '../src/lib/record';
import type { Ms } from '../src/lib/time';

type Fields<T extends BaseRecord> = Omit<T, keyof BaseRecord>;
type Overrides<T extends BaseRecord> = Partial<T>;

let counter = 0;

/** A different number each call. Use it for names and slugs that must not collide. */
export function sequence(): number {
  return ++counter;
}

/** Start the sequence again. Runs after each test. */
export function resetSequence(): void {
  counter = 0;
}

/**
 * Build a record maker. `defaults` runs on every call, so each record gets fresh values.
 * Overrides may set any field, including `id`, `createdAt` and `deletedAt`.
 */
export function factory<T extends BaseRecord>(defaults: (n: number) => Fields<T>) {
  return (overrides: Overrides<T> = {}, at?: Ms): T => {
    const base = create<T>(defaults(sequence()) as Parameters<typeof create<T>>[0], at);
    return { ...base, ...overrides };
  };
}

if (typeof afterEach === 'function') afterEach(resetSequence);

/** A record with one text field, for tests of the store and record helpers themselves. */
export type Thing = BaseRecord & { title: string };

/** `makeThing({ title: 'Pens' })` */
export const makeThing = factory<Thing>((n) => ({ title: `Thing ${n}` }));

/* ---------- GLOW (water, medicine, sips, salon, gym) ---------- */
import type { DoseLog, Med } from '../src/features/medicine/store';
import { blankMed } from '../src/features/medicine/store';

/** A medicine with a name and no dose, gap or maximum (HS-1). */
export const makeMed = factory<Med>((n) => ({ ...blankMed(), name: `Med ${n}` }));
export const makeDose = factory<DoseLog>((n) => ({ medId: `m${n}`, medName: `Med ${n}`, at: 0 }));

/* ---------- SQUAD notes ---------- */
import type { Attachment, Folder, Note, Sketch } from '../src/features/notes/store';

/** A live note with one empty paragraph. */
export const makeNote = factory<Note>((n) => ({
  title: `Note ${n}`, folderId: null, tags: [], pinned: false, locked: false, sharedWith: [],
  blocks: [{ id: `b${n}`, type: 'text', text: '', style: 'Body', marks: [] }], doneToBottom: false, binnedAt: null, taskId: null,
}));
export const makeFolder = factory<Folder>((n) => ({ name: `Folder ${n}`, color: 'lime', parentId: null }));
export const makeAttachment = factory<Attachment>((n) => ({ noteId: `n${n}`, kind: 'file', media: null, name: `File ${n}`, info: '', caption: '' }));
export const makeSketch = factory<Sketch>((n) => ({ noteId: `n${n}`, strokes: [] }));
