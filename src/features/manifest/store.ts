import { newId } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create, purgeTombstones, remove, touch, unremove } from '@/lib/record';
import { persisted } from '@/lib/store';
import { addDays, dayKey, now, type Day, type Min, type Ms } from '@/lib/time';
import { TILE_BG } from './art';
import {
  compactLit, dayComplete, markOf, sessionKey, withDay,
  type Area, type CameTrue, type Manifestation, type Picture, type Recording, type SessionMark,
} from './logic';
import { toV2 } from './migrate';

export * from './logic';

export type ManifestData = {
  items: Manifestation[];
  recordings: Recording[];
  pictures: Picture[];
  marks: SessionMark[];
  cameTrue: CameTrue[];
  /** Days on which every session was done, sorted. */
  lit: Day[];
};

type MarkPatch = Partial<Pick<SessionMark, 'read' | 'heard'>>;

type ManifestActions = {
  upsertItem: (m: Manifestation) => void;
  upsertRecording: (r: Recording) => void;
  /** Drops a recording record. The caller removes the file. */
  dropRecording: (id: string) => void;
  setMark: (day: Day, itemId: string, slotId: string, patch: MarkPatch) => void;
  /** Marks a session done. Returns true when that lights the day. A second call does nothing. */
  complete: (day: Day, itemId: string, slotId: string, at?: Ms) => boolean;
  /** Takes a done mark back. Unlights the day when it no longer holds. */
  undoComplete: (day: Day, slotId: string) => void;
  removeItem: (id: string) => void;
  restoreItem: (id: string) => void;
  /** Drops the item and its marks for good, and unlinks its pictures. */
  finalizeItem: (id: string) => void;
  setPaused: (id: string, paused: boolean, at?: Ms) => void;
  markCameTrue: (id: string, day: Day, note: string, goalId?: string | null) => string | null;
  undoCameTrue: (cameTrueId: string) => void;
  addPictures: (list: Picture[]) => void;
  editPicture: (id: string, patch: Partial<Pick<Picture, 'title' | 'area' | 'manifestationIds'>>) => void;
  removePicture: (id: string) => void;
  restorePicture: (id: string) => void;
  finalizePicture: (id: string) => void;
  /** Link pictures to a manifestation (applied when a draft is saved). */
  linkPictures: (pictureIds: readonly string[], itemId: string) => void;
  /** Used by the launch migration: replaces a recording or picture file reference. */
  setRecordingMedia: (id: string, patch: Partial<Pick<Recording, 'media' | 'legacyUri' | 'missing' | 'secs'>>) => void;
  setPictureMedia: (id: string, patch: Partial<Pick<Picture, 'media' | 'legacyUri' | 'missing' | 'width' | 'height'>>) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    manifest: ManifestData;
  }
}

/** A fresh install: nothing to manifest yet. */
export const empty = (): ManifestData => ({ items: [], recordings: [], pictures: [], marks: [], cameTrue: [], lit: [] });

const sid = (slug: string) => `seed:manifest:${slug}`;

/** Sample manifestations, vision board, wins and a 12 day streak from the Manifest artboards. Demo only. */
export const seed = (at: Ms = now()): ManifestData => {
  const today = dayKey(at);
  const base = { createdAt: at, updatedAt: at, deletedAt: null };
  const since = (days: number) => addDays(today, -(days - 1));
  const slot = (item: string, h: number, m = 0) => ({ id: sid(`${item}-${h * 60 + m}`), minutes: h * 60 + m });
  const rec = (slug: string, label: string, secs: number): Recording => ({
    id: sid(`rec-${slug}`), manifestationId: sid(slug), media: null, legacyUri: null, missing: false, secs, source: 'sample', label, ...base,
  });
  const item = (slug: string, title: string, text: string, mode: Manifestation['mode'], slots: Manifestation['slots'], days: number, recordingId: string | null): Manifestation => ({
    id: sid(slug), title, titleLocked: false, text, mode, slots, recordingId, goalId: null, since: since(days), countsFrom: since(days), pausedAt: null, cameTrueAt: null, ...base,
  });
  const run = [slot('run', 6, 30), slot('run', 13), slot('run', 22)];
  const home = [slot('home', 6, 30)];
  const japan = [slot('japan', 22)];
  const mark = (itemSlug: string, s: { id: string }, read: boolean, heard: boolean): SessionMark => ({
    id: `${today}:${s.id}`, manifestationId: sid(itemSlug), slotId: s.id, day: today, read, heard, done: true, doneAt: at, ...base,
  });
  const pic = (n: number, slug: string, title: string, area: Area, art: Picture['art'], bg: string, tall: boolean, links: string[]): Picture => ({
    id: sid(slug), title, area, media: null, legacyUri: null, missing: false, art, bg: TILE_BG[n] ?? bg, width: 300, height: tall ? 400 : 300,
    manifestationIds: links.map(sid), sort: n, ...base,
  });
  return {
    items: [
      item('run', 'Run 10 km', 'I am strong, calm and ready for my 10 km run.', 'Both', run, 64, sid('rec-run')),
      item('home', 'Home with a balcony', 'I am at home in my bright flat with a balcony.', 'Read', home, 342, null),
      item('japan', 'See Japan in spring', 'I am walking under the cherry blossoms in Kyoto.', 'Listen', japan, 281, sid('rec-japan')),
    ],
    recordings: [rec('run', 'run-10k', 72), rec('japan', 'japan-spring', 64)],
    pictures: [
      pic(0, 'p1', 'See Japan in spring', 'Travel', 'mountain', '#ffd6e7', true, ['japan', 'run']),
      pic(1, 'p2', 'Run 10 km', 'Body', 'shoe', '#e2f0e8', false, ['run']),
      pic(2, 'p3', 'Home with a balcony', 'Home', 'house', '#fff1bd', false, ['home', 'run']),
      pic(3, 'p4', 'Lead my own team', 'Work', 'laptop', '#dfeefa', true, []),
      pic(4, 'p5', 'Family trip every year', 'Travel', 'family', '#ffe7d6', false, []),
      pic(5, 'p6', 'A garden that grows', 'Home', 'plant', '#ddf1e6', false, []),
    ],
    marks: [mark('run', run[0], true, true), mark('home', home[0], true, false), mark('run', run[1], true, true), mark('japan', japan[0], false, true)],
    cameTrue: [
      { id: sid('c1'), manifestationId: null, title: 'Promotion at work', note: '', day: addDays(today, -130), startedOn: addDays(today, -340), goalId: null, ...base },
      { id: sid('c2'), manifestationId: null, title: 'Bought my first car', note: '', day: addDays(today, -640), startedOn: addDays(today, -1005), goalId: null, ...base },
    ],
    lit: Array.from({ length: 12 }, (_, i) => addDays(today, -(12 - i))),
  };
};

const mediaOf = (d: ManifestData): MediaRef[] =>
  [...d.recordings.map((r) => r.media), ...d.pictures.map((p) => p.media)].filter((m): m is MediaRef => m !== null);

const setWhere = <T extends { id: string }>(list: readonly T[], id: string, fn: (r: T) => T): T[] => list.map((r) => (r.id === id ? fn(r) : r));

export const useManifest = persisted('manifest', {
  version: 2,
  empty,
  seed,
  media: mediaOf,
  migrations: { 2: toV2(seed, empty) },
  actions: (set, get): ManifestActions => ({
    upsertItem: (m) => set((d) => ({ items: d.items.some((x) => x.id === m.id) ? setWhere(d.items, m.id, () => m) : [...d.items, m] })),
    upsertRecording: (r) => set((d) => ({ recordings: d.recordings.some((x) => x.id === r.id) ? setWhere(d.recordings, r.id, () => r) : [...d.recordings, r] })),
    dropRecording: (id) => set((d) => ({ recordings: d.recordings.filter((r) => r.id !== id), items: d.items.map((m) => (m.recordingId === id ? touch(m, { recordingId: null }) : m)) })),

    setMark: (day, itemId, slotId, patch) =>
      set((d) => {
        const id = sessionKey(day, slotId);
        const found = d.marks.find((m) => m.id === id);
        if (found) return { marks: setWhere(d.marks, id, (m) => touch(m, patch)) };
        const mk = create<SessionMark>({ id, manifestationId: itemId, slotId, day, read: false, heard: false, done: false, doneAt: null, ...patch });
        return { marks: [...d.marks, mk] };
      }),

    complete: (day, itemId, slotId, at = now()) => {
      if (markOf(get().marks, day, slotId).done) return false;
      get().setMark(day, itemId, slotId, {});
      set((d) => ({ marks: setWhere(d.marks, sessionKey(day, slotId), (m) => touch(m, { done: true, doneAt: at }, at)) }));
      const s = get();
      const lights = dayComplete(s.items, s.marks, day);
      if (lights) set({ lit: compactLit(withDay(s.lit, day), dayKey(at)) });
      return lights;
    },

    undoComplete: (day, slotId) => {
      set((d) => ({ marks: d.marks.map((m) => (m.day === day && m.slotId === slotId ? touch(m, { done: false, doneAt: null }) : m)) }));
      const s = get();
      if (s.lit.includes(day) && !dayComplete(s.items, s.marks, day)) set({ lit: s.lit.filter((x) => x !== day) });
    },

    removeItem: (id) => set((d) => ({ items: purgeTombstones(setWhere(d.items, id, (m) => remove(m)), now()) })),
    restoreItem: (id) => set((d) => ({ items: setWhere(d.items, id, (m) => unremove(m)) })),
    finalizeItem: (id) =>
      set((d) => ({
        items: d.items.filter((m) => m.id !== id),
        marks: d.marks.filter((m) => m.manifestationId !== id),
        pictures: d.pictures.map((p) => (p.manifestationIds.includes(id) ? touch(p, { manifestationIds: p.manifestationIds.filter((x) => x !== id) }) : p)),
        recordings: d.recordings.map((r) => (r.manifestationId === id ? touch(r, { manifestationId: null }) : r)),
      })),
    setPaused: (id, paused, at = now()) => set((d) => ({ items: setWhere(d.items, id, (m) => touch(m, { pausedAt: paused ? at : null }, at)) })),

    markCameTrue: (id, day, note, goalId = null) => {
      const m = get().items.find((x) => x.id === id);
      if (!m) return null;
      const row = create<CameTrue>({ manifestationId: id, title: m.title, note: note.trim(), day, startedOn: m.since, goalId });
      set((d) => ({ cameTrue: [...d.cameTrue, row], items: setWhere(d.items, id, (x) => touch(x, { cameTrueAt: day })) }));
      return row.id;
    },
    undoCameTrue: (cameTrueId) => {
      const row = get().cameTrue.find((c) => c.id === cameTrueId);
      if (!row) return;
      set((d) => ({
        cameTrue: d.cameTrue.filter((c) => c.id !== cameTrueId),
        items: d.items.map((m) => (m.id === row.manifestationId ? touch(m, { cameTrueAt: null }) : m)),
      }));
    },

    addPictures: (list) => set((d) => ({ pictures: [...d.pictures, ...list] })),
    editPicture: (id, patch) => set((d) => ({ pictures: setWhere(d.pictures, id, (p) => touch(p, patch)) })),
    removePicture: (id) => set((d) => ({ pictures: setWhere(d.pictures, id, (p) => remove(p)) })),
    restorePicture: (id) => set((d) => ({ pictures: setWhere(d.pictures, id, (p) => unremove(p)) })),
    finalizePicture: (id) => set((d) => ({ pictures: d.pictures.filter((p) => p.id !== id) })),
    linkPictures: (ids, itemId) =>
      set((d) => ({ pictures: d.pictures.map((p) => (ids.includes(p.id) && !p.manifestationIds.includes(itemId) ? touch(p, { manifestationIds: [...p.manifestationIds, itemId] }) : p)) })),

    setRecordingMedia: (id, patch) => set((d) => ({ recordings: setWhere(d.recordings, id, (r) => touch(r, patch)) })),
    setPictureMedia: (id, patch) => set((d) => ({ pictures: setWhere(d.pictures, id, (p) => touch(p, patch)) })),
  }),
});

export const newManifestId = (): string => newId();
export type { Min };
