import { newId, seedId, type Id } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create, remove as tombstone, touch, unremove, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted } from '@/lib/store';
import { addDays, atMin, dayKey, DAY_MS, now as clockNow, weekday, type Ms } from '@/lib/time';

export type TextStyleName = 'Title' | 'Heading' | 'Body' | 'Mono';
export type Mark = 'Bold' | 'Italic' | 'Underline' | 'Strike' | 'Highlight';
export type ListStyle = 'Bullets' | 'Numbers' | 'Quote';

export type CheckItem = { id: string; text: string; done: boolean };

/** One paragraph, checklist, table or pointer to a file, sketch or other note. */
export type Block =
  | { id: string; type: 'text'; text: string; style: TextStyleName; marks: Mark[]; list?: ListStyle; collapsed?: boolean }
  | { id: string; type: 'check'; items: CheckItem[] }
  | { id: string; type: 'table'; rows: string[][] }
  | { id: string; type: 'attach'; attachmentId: Id }
  | { id: string; type: 'sketch'; sketchId: Id }
  | { id: string; type: 'link'; noteId: Id };

export type TextBlock = Extract<Block, { type: 'text' }>;

/** One pen stroke on a sketch, in the sketch's 358 x 560 space. */
export type Stroke = { d: string; color: string; width: number; opacity?: number };

export type FolderColor = 'lime' | 'lav' | 'pink' | 'yellow';

/** Id of the system folder Ideas. It always exists, cannot be renamed or deleted, and Quick add files ideas here. */
export const IDEAS_ID = 'ideas';

export type Folder = BaseRecord & { name: string; color: FolderColor; parentId: Id | null; system?: 'ideas' };

export type Note = BaseRecord & {
  title: string;
  folderId: Id | null;
  tags: string[];
  pinned: boolean;
  locked: boolean;
  /** P2: squad link ids. Empty until sharing ships. */
  sharedWith: string[];
  blocks: Block[];
  /** Ticked checklist items move below the open ones. */
  doneToBottom: boolean;
  /** When the note went to the bin. Null while it is in a list. `deletedAt` is the sync tombstone. */
  binnedAt: Ms | null;
  /** The task made from this note. */
  taskId: Id | null;
};

export type AttachKind = 'image' | 'file' | 'audio' | 'scan';

/** A photo, file or recording. The bytes are in `media`. Files do not sync. */
export type Attachment = BaseRecord & {
  noteId: Id;
  kind: AttachKind;
  media: MediaRef | null;
  /** A cache uri from before files were copied (build apk-141bb7b). Shown only while the file still exists. */
  legacyUri?: string;
  name: string;
  info: string;
  caption: string;
  secs?: number;
  ocrText?: string;
};

export type Sketch = BaseRecord & { noteId: Id; strokes: Stroke[] };

export type SortKey = 'edited' | 'oldest' | 'created' | 'title';
export const SORTS: readonly { key: SortKey; label: string }[] = [
  { key: 'edited', label: 'Newest edited' },
  { key: 'oldest', label: 'Oldest edited' },
  { key: 'created', label: 'Newest created' },
  { key: 'title', label: 'Title A to Z' },
];

export const BIN_DAYS = 30;
export const COLORS: readonly FolderColor[] = ['lime', 'lav', 'pink', 'yellow'];

export type NotesData = {
  notes: Note[];
  folders: Folder[];
  attachments: Attachment[];
  sketches: Sketch[];
  /** List or gallery on NoteList. Device only. */
  view: 'List' | 'Gallery';
  /** The chosen sort per kind of list. Device only. */
  sorts: Record<string, SortKey>;
};

type NoteEdit = Partial<Omit<Note, keyof BaseRecord>>;

type NotesActions = {
  /** Make an empty note. The editor does not call this until the first change. */
  create: (folderId?: Id | null, id?: Id) => Id;
  /** Add a finished note. */
  add: (note: NoteEdit & { id?: Id }) => Id;
  update: (id: Id, p: NoteEdit) => void;
  setBlocks: (id: Id, fn: (b: Block[]) => Block[]) => void;
  updateBlock: (id: Id, blockId: string, p: Partial<Block>) => void;
  toggleItem: (id: Id, blockId: string, itemId: string) => void;
  /** Move to the bin. */
  bin: (id: Id) => void;
  /** Take out of the bin. A note whose folder is gone comes back with no folder. */
  unbin: (id: Id) => void;
  /** Gone for good: the note, its attachments and its sketches are tombstoned and emptied. */
  destroy: (id: Id) => void;
  addFolder: (name: string, parentId?: Id | null) => Id;
  renameFolder: (id: Id, name: string) => void;
  recolorFolder: (id: Id, color: FolderColor) => void;
  /** Notes move to no folder, subfolders move up one level. */
  deleteFolder: (id: Id) => void;
  addAttachment: (a: Omit<Attachment, keyof BaseRecord> & { id?: Id }) => Id;
  removeAttachment: (id: Id) => void;
  restoreAttachment: (id: Id) => void;
  /** Create or replace a sketch's strokes. */
  saveSketch: (id: Id, noteId: Id, strokes: Stroke[]) => void;
  setView: (v: 'List' | 'Gallery') => void;
  setSort: (kind: string, sort: SortKey) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    notes: NotesData;
  }
}

/** The system folder. It is not stored: it always exists, so it is added by `foldersOf`. */
export const IDEAS: Folder = { id: IDEAS_ID, name: 'Ideas', color: 'lav', parentId: null, system: 'ideas', createdAt: 0, updatedAt: 0, deletedAt: null };

/** Live folders with the system folder Ideas first. */
export const foldersOf = (s: Pick<NotesData, 'folders'>): Folder[] => [IDEAS, ...s.folders.filter((f) => f.deletedAt === null && f.id !== IDEAS_ID)];

/** A fresh install: no notes and no folders of your own (Ideas is always there). */
export const empty = (): NotesData => ({ notes: [], folders: [], attachments: [], sketches: [], view: 'List', sorts: {} });

/* ---------- v1 (build apk-141bb7b) ---------- */

type V1Block =
  | { id: string; type: 'text'; text: string; style: TextStyleName; marks: Mark[]; list?: ListStyle; collapsed?: boolean }
  | { id: string; type: 'check'; items: CheckItem[] }
  | { id: string; type: 'table'; rows: string[][] }
  | { id: string; type: 'file'; name: string; uri: string; info: string }
  | { id: string; type: 'image'; uri: string; caption: string }
  | { id: string; type: 'audio'; uri: string; secs: number }
  | { id: string; type: 'link'; noteId: string };
type V1Note = {
  id: string; title: string; folder: string | null; tags: string[]; pinned: boolean; locked: boolean; shared: boolean; blocks: V1Block[];
  sketch?: Stroke[]; createdAt: number; updatedAt: number; deletedAt?: number;
};
type V1Folder = { id: string; name: string; color: FolderColor };
type V1Data = { notes: V1Note[]; folders: V1Folder[]; view: 'List' | 'Gallery' };

const BALCONY: Stroke[] = [
  { d: 'M34 92c90-6 200 4 290-2 4 120-4 250 2 366-100 6-196-4-292 2-6-120 4-250 0-366z', color: '#1d1d1f', width: 5 },
  { d: 'M200 300c30-4 60 2 84 0 2 26-2 52 0 80-28 4-56-2-84 0 0-28 2-54 0-80zM204 296c-2-20 0-38 2-52 26-2 50 0 74 0 2 16 2 34 2 52', color: '#1d1d1f', width: 5 },
  { d: 'M70 220c16-4 36-2 50 0l-8 48c-12 2-24 2-34 0zM94 216c-2-26-18-40-30-44M96 216c0-30 10-50 26-58M95 214c-2-28 0-50 2-70', color: '#6b4eff', width: 5 },
  { d: 'M70 390c16-4 36-2 50 0l-8 44c-12 2-24 2-34 0zM94 386c-4-22-16-32-28-36M96 386c2-24 12-38 24-42', color: '#6b4eff', width: 5 },
  { d: 'M236 150c20-14 52-8 56 10s-30 28-52 18-20-22-4-28z', color: '#ff6a13', width: 5 },
];

type Seed = Partial<V1Note> & { title: string; blocks: V1Block[]; when: number };

/**
 * The first build's sample data, in the v1 shape. It is also the source of this build's sample data
 * (`seed` converts it) and it is how the migration drops sample notes the user never touched (D6).
 */
export const v1Seed = (now: Ms = clockNow()): V1Data => {
  let n = 0;
  const bid = () => `b${++n}`;
  const t = (text: string, style: TextStyleName = 'Body'): V1Block => ({ id: bid(), type: 'text', text, style, marks: [] });
  const ck = (items: [string, boolean][]): V1Block => ({ id: bid(), type: 'check', items: items.map(([text, done]) => ({ id: bid(), text, done })) });
  const today = dayKey(now);
  const at = (daysAgo: number, h: number, m: number) => Math.min(atMin(addDays(today, -daysAgo), h * 60 + m), now - 60000 * (daysAgo + 1));
  /** Most recent given weekday (0 Monday) strictly before today. */
  const lastWeekday = (wd: number, h: number) => at(((weekday(today) - wd + 7) % 7) || 7, h, 0);
  const seeds: Seed[] = [
    {
      title: 'Mumbai trip', pinned: true, tags: ['trip'], when: now - 3 * 60000,
      blocks: [
        t('Two nights. Pack light. Save room for vada pav.'),
        ck([['Book cab to airport', true], ['Print ticket', true], ['Pack charger', false], ['Call Asha', false], ['Download a movie', false]]),
        { id: bid(), type: 'table', rows: [['Day', 'Plan'], ['Monday', 'Land, dinner with Asha'], ['Tuesday', 'Gym, meetings']] },
        { id: bid(), type: 'file', name: 'Hotel booking, scanned', uri: '', info: '2 pages' },
      ],
    },
    { title: 'Sunday family quiz', folder: 'ideas', when: at(0, 21, 12), blocks: [t('Use the flash cards'), t('Rounds: capitals, Bollywood songs, old family photos. Winner picks Sunday lunch.')] },
    { title: 'Trainer tips', folder: 'gym', when: at(0, 8, 5), blocks: [t('Slow down on squats'), t('Three seconds down, pause, drive up. Knees out. Breathe before each rep.')] },
    { title: 'Locked note', locked: true, when: lastWeekday(6, 10), blocks: [t('Bank locker number and nominee details.')] },
    { title: 'Balcony plan', folder: 'home', when: lastWeekday(4, 18), blocks: [], sketch: BALCONY },

    { title: 'Water tank alert app', folder: 'ideas', when: at(9, 22, 10), blocks: [t('A float sensor in the building tank pings everyone before it runs dry.')] },
    { title: 'Podcast with Kabir', folder: 'ideas', when: at(11, 23, 40), blocks: [t('Ten episodes on first jobs. Record on Sundays.')] },
    { title: 'Birthday surprise for Maa', folder: 'ideas', tags: ['gifts'], when: at(13, 20, 0), blocks: [ck([['Order the cake', true], ['Call her school friends', false], ['Print the old photos', false]])] },
    { title: 'Short film idea', folder: 'ideas', when: at(16, 1, 15), blocks: [t('Two strangers share an umbrella across one Mumbai monsoon evening.')] },
    { title: 'Café name ideas', folder: 'ideas', when: at(19, 19, 30), blocks: [t('Second Cup. Chai Theory. The Slow Pour.')] },
    { title: 'Weekend side project', folder: 'ideas', tags: ['work'], when: at(23, 11, 0), blocks: [t('A tiny site that turns a grocery bill photo into a list.')] },
    { title: 'Gift ideas for Asha', folder: 'ideas', tags: ['gifts'], when: at(27, 21, 5), blocks: [ck([['Pottery class voucher', false], ['Kindle cover', false], ['Handwritten letter', true]])] },
    { title: 'One year of notes', folder: 'ideas', tags: ['work'], when: at(34, 9, 45), blocks: [t('What worked: small habits, one list, no guilt.')] },

    { title: 'Push day numbers', folder: 'gym', when: at(8, 7, 30), blocks: [{ id: bid(), type: 'table', rows: [['Lift', 'Weight'], ['Bench', '60 kg x 8'], ['Shoulder press', '22 kg x 10']] }] },
    { title: 'Protein list', folder: 'gym', tags: ['recipes'], when: at(15, 13, 0), blocks: [ck([['Paneer', true], ['Greek yogurt', false], ['Eggs', true], ['Chana', false]])] },
    { title: 'Stretch routine', folder: 'gym', when: at(22, 6, 50), blocks: [t('Hip flexors, hamstrings, cat cow. Five minutes after every session.')] },
    { title: 'Running shoe sizes', folder: 'gym', when: at(40, 18, 20), blocks: [t('UK 9 in most brands. UK 9.5 for narrow fits.')] },

    { title: 'Paneer tikka', folder: 'home', tags: ['recipes'], when: at(10, 20, 30), blocks: [t('Hung curd, kasuri methi, mustard oil. Rest two hours. Grill on high.')] },
    { title: 'Dal makhani', folder: 'home', tags: ['recipes'], when: at(14, 21, 0), blocks: [t('Soak overnight. Slow cook four hours. Butter at the end, not the start.')] },
    { title: 'Grocery staples', folder: 'home', shared: true, when: at(4, 17, 10), blocks: [ck([['Atta', true], ['Toor dal', false], ['Ghee', false], ['Basmati', true]])] },
    { title: 'Wi-Fi and router', folder: 'home', when: at(20, 12, 0), blocks: [t('Router is behind the TV. Restart from the plug, wait one minute.')] },
    { title: 'Plumber and electrician', folder: 'home', when: at(25, 10, 30), blocks: [t('Raju for taps. Imran for wiring. Both come before 10 am.')] },
    { title: 'Plant watering', folder: 'home', when: at(29, 8, 0), blocks: [t('Tulsi daily. Money plant twice a week. Snake plant every two weeks.')] },
    { title: 'Festival cleaning', folder: 'home', when: at(31, 16, 0), blocks: [ck([['Fans', true], ['Kitchen tiles', false], ['Balcony', false]])] },
    { title: 'Rent and maintenance dates', folder: 'home', when: at(45, 9, 0), blocks: [t('Rent on the 5th. Society maintenance every quarter.')] },
    { title: 'Guest room ideas', folder: 'home', when: at(52, 22, 0), blocks: [t('Sofa bed, warm lamp, one shelf of books.')] },

    { title: 'Goa trip ideas', tags: ['trip'], shared: true, when: at(6, 23, 0), blocks: [t('North for the first two days, then a quiet stay in the south.')] },
    { title: 'Monday meeting notes', tags: ['work'], when: at(3, 11, 30), blocks: [t('Ship the beta by the 20th. Kabir owns testing.')] },
  ];

  const deleted: Seed[] = [
    { title: 'Old shopping list', when: at(12, 10, 0), deletedAt: now - 2 * DAY_MS, blocks: [ck([['Soap', true], ['Bulbs', true]])] },
    { title: 'Draft wish for Rohan', when: at(20, 21, 0), deletedAt: now - 5 * DAY_MS, blocks: [t('Happy birthday bro, have the best year yet.')] },
    { title: 'Random thoughts', when: at(30, 1, 0), deletedAt: now - 9 * DAY_MS, blocks: [t('Maybe learn the guitar this winter.')] },
  ];

  const build = (s: Seed, i: number): V1Note => {
    const { when, ...rest } = s;
    return { id: `n${i + 1}`, folder: null, tags: [], pinned: false, locked: false, shared: false, createdAt: when, updatedAt: when, ...rest };
  };
  return {
    notes: [...seeds, ...deleted].map(build),
    folders: [
      { id: 'ideas', name: 'Ideas', color: 'lav' },
      { id: 'gym', name: 'Gym', color: 'pink' },
      { id: 'home', name: 'Home', color: 'yellow' },
    ],
    view: 'List',
  };
};

const V1_EMPTY: V1Data = { notes: [], folders: [], view: 'List' };

/** Turn v1 data into the v2 shape. `ids` names the ids to give (sample data uses `seed:notes:` ids). */
export function fromV1(old: Partial<V1Data> & Record<string, unknown>, at: Ms, opts: { sample?: boolean; allFolders?: V1Folder[] } = {}): NotesData {
  const sample = !!opts.sample;
  const idOf = (kind: string, id: string) => (sample ? seedId('notes', `${kind}-${id}`) : id);
  const oldNotes = (old.notes ?? []) as V1Note[];
  const given = ((old.folders ?? []) as V1Folder[]);
  // A folder the user's notes still use must survive even when it was a sample folder they never changed.
  const known = new Set(given.map((f) => f.id));
  const wanted = oldNotes.map((n) => n.folder).filter((f): f is string => !!f && !known.has(f));
  const folderSrc = [...given, ...(opts.allFolders ?? []).filter((f) => wanted.includes(f.id) && !known.has(f.id))];

  const folders: Folder[] = [];
  for (const f of folderSrc) {
    if (f.id === IDEAS_ID) continue;
    folders.push({ id: idOf('folder', f.id), name: f.name, color: f.color, parentId: null, createdAt: at, updatedAt: at, deletedAt: null });
  }
  const folderIds = new Set([IDEAS_ID, ...folders.map((f) => f.id)]);
  const folderOf = (f: string | null | undefined): Id | null => {
    if (!f) return null;
    const id = f === IDEAS_ID ? IDEAS_ID : idOf('folder', f);
    return folderIds.has(id) ? id : null;
  };

  const attachments: Attachment[] = [];
  const sketches: Sketch[] = [];
  const notes: Note[] = oldNotes.map((n) => {
    const noteId = idOf('note', n.id);
    const blocks: Block[] = [];
    for (const b of n.blocks ?? []) {
      if (b.type === 'file' || b.type === 'image' || b.type === 'audio') {
        // A v1 file block with no uri had no file behind it (a sample placeholder). Only sample data keeps it.
        if (!sample && !b.uri) continue;
        const id = idOf('att', b.id);
        const base = { id, createdAt: n.createdAt, updatedAt: n.updatedAt, deletedAt: null, noteId, media: null };
        if (b.type === 'file') attachments.push({ ...base, kind: 'file', legacyUri: b.uri || undefined, name: b.name, info: b.info, caption: '' });
        else if (b.type === 'image') attachments.push({ ...base, kind: 'image', legacyUri: b.uri || undefined, name: b.caption || 'Photo', info: '', caption: b.caption });
        else attachments.push({ ...base, kind: 'audio', legacyUri: b.uri || undefined, name: 'Recording', info: '', caption: '', secs: b.secs });
        blocks.push({ id: idOf('blk', b.id), type: 'attach', attachmentId: id });
      } else if (b.type === 'text' || b.type === 'check' || b.type === 'table' || b.type === 'link') {
        blocks.push(sample ? ({ ...b, id: idOf('blk', b.id), ...(b.type === 'link' ? { noteId: idOf('note', b.noteId) } : {}) } as Block) : (b as Block));
      }
    }
    if (n.sketch?.length) {
      const sid = idOf('sketch', n.id);
      sketches.push({ id: sid, noteId, strokes: n.sketch, createdAt: n.createdAt, updatedAt: n.updatedAt, deletedAt: null });
      blocks.push({ id: idOf('blk', `${n.id}-sketch`), type: 'sketch', sketchId: sid });
    }
    return {
      id: noteId, title: n.title ?? '', folderId: folderOf(n.folder), tags: n.tags ?? [], pinned: !!n.pinned, locked: !!n.locked,
      sharedWith: [], blocks, doneToBottom: false, binnedAt: n.deletedAt ?? null, taskId: null,
      createdAt: n.createdAt, updatedAt: n.updatedAt, deletedAt: null,
    };
  });
  return { notes, folders, attachments, sketches, view: old.view === 'Gallery' ? 'Gallery' : 'List', sorts: {} };
}

/** Sample data from the Notes artboards: 28 notes in three folders and three in the bin. */
export const seed = (now: Ms = clockNow()): NotesData => fromV1(v1Seed(now), now, { sample: true });

const dropV1Seed = dropSeedStep<V1Data>(v1Seed, () => V1_EMPTY, ['id', 'createdAt', 'updatedAt', 'deletedAt']);

const SEED_ID = /^seed:/;
const isV2 = (r: unknown): boolean => typeof r === 'object' && r !== null && 'binnedAt' in r;

const patch = <T extends BaseRecord>(list: T[], id: Id, fn: (r: T) => T): T[] => list.map((r) => (r.id === id ? fn(r) : r));

const blankText = (): TextBlock => ({ id: newId(), type: 'text', text: '', style: 'Body', marks: [] });

export const useNotes = persisted('notes', {
  version: 2,
  empty,
  seed,
  media: (d) => d.attachments.flatMap((a) => (a.media ? [a.media] : [])),
  migrations: {
    2: (old, ctx) => {
      const list = (v: unknown) => (Array.isArray(v) ? v : []);
      // v2 rows (and v2 sample rows) can only be present after a downgrade and upgrade. Keep real ones.
      const real = (r: unknown) => !SEED_ID.test(String((r as { id?: string }).id));
      const v2Notes = list(old.notes).filter(isV2).filter(real);
      const v1Notes = list(old.notes).filter((n) => !isV2(n));
      const dropped = dropV1Seed({ ...old, notes: v1Notes, folders: list(old.folders).filter((f) => !('parentId' in (f as object))) } as never, ctx) as unknown as V1Data;
      const out = fromV1(dropped, ctx.now, { allFolders: v1Seed(ctx.now).folders });
      if (v2Notes.length === 0) return out as never;
      const v2Folders = list(old.folders).filter((f) => 'parentId' in (f as object)).filter(real);
      return {
        ...out,
        notes: [...v2Notes, ...out.notes],
        folders: [...v2Folders, ...out.folders],
        attachments: [...list(old.attachments).filter(real), ...out.attachments],
        sketches: [...list(old.sketches).filter(real), ...out.sketches],
      } as never;
    },
  },
  actions: (set, get): NotesActions => ({
    create: (folderId = null, id = newId()) => {
      const note = create<Note>({ id, title: '', folderId, tags: [], pinned: false, locked: false, sharedWith: [], blocks: [blankText()], doneToBottom: false, binnedAt: null, taskId: null });
      set((s) => ({ notes: [note, ...s.notes] }));
      return id;
    },
    add: (n) => {
      const note = create<Note>({
        title: '', folderId: null, tags: [], pinned: false, locked: false, sharedWith: [], blocks: [blankText()], doneToBottom: false, binnedAt: null, taskId: null, ...n,
      });
      set((s) => ({ notes: [note, ...s.notes] }));
      return note.id;
    },
    update: (id, p) => set((s) => ({ notes: patch(s.notes, id, (n) => touch(n, p)) })),
    setBlocks: (id, fn) => set((s) => ({ notes: patch(s.notes, id, (n) => touch(n, { blocks: fn(n.blocks) })) })),
    updateBlock: (id, blockId, p) =>
      set((s) => ({ notes: patch(s.notes, id, (n) => touch(n, { blocks: n.blocks.map((b) => (b.id === blockId ? ({ ...b, ...p } as Block) : b)) })) })),
    toggleItem: (id, blockId, itemId) =>
      set((s) => ({
        notes: patch(s.notes, id, (n) =>
          touch(n, { blocks: n.blocks.map((b) => (b.id === blockId && b.type === 'check' ? { ...b, items: b.items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) } : b)) }),
        ),
      })),
    bin: (id) => set((s) => ({ notes: patch(s.notes, id, (n) => (n.binnedAt ? n : { ...touch(n, { pinned: false }), binnedAt: clockNow() })) })),
    unbin: (id) =>
      set((s) => {
        const live = new Set(foldersOf(s).map((f) => f.id));
        return { notes: patch(s.notes, id, (n) => ({ ...touch(n), binnedAt: null, folderId: n.folderId && live.has(n.folderId) ? n.folderId : null })) };
      }),
    destroy: (id) => {
      const at = clockNow();
      set((s) => ({
        notes: patch(s.notes, id, (n) => ({ ...tombstone(n, at), blocks: [], title: '', tags: [], pinned: false })),
        attachments: s.attachments.map((a) => (a.noteId === id ? { ...(a.deletedAt === null ? tombstone(a, at) : a), media: null, legacyUri: undefined, name: '', caption: '' } : a)),
        sketches: s.sketches.map((k) => (k.noteId === id ? { ...(k.deletedAt === null ? tombstone(k, at) : k), strokes: [] } : k)),
      }));
    },
    addFolder: (name, parentId = null) => {
      const live = foldersOf(get());
      const folder = create<Folder>({ name: name.trim(), color: COLORS[(live.length + 1) % COLORS.length], parentId });
      set((s) => ({ folders: [...s.folders, folder] }));
      return folder.id;
    },
    renameFolder: (id, name) => set((s) => ({ folders: patch(s.folders, id, (f) => touch(f, { name: name.trim() })) })),
    recolorFolder: (id, color) => set((s) => ({ folders: patch(s.folders, id, (f) => touch(f, { color })) })),
    deleteFolder: (id) => {
      if (id === IDEAS_ID) return;
      const at = clockNow();
      set((s) => ({
        folders: s.folders.map((f) => (f.id === id ? tombstone(f, at) : f.parentId === id ? touch(f, { parentId: null }, at) : f)),
        notes: s.notes.map((n) => (n.folderId === id ? touch(n, { folderId: null }, at) : n)),
      }));
    },
    addAttachment: (a) => {
      const rec = create<Attachment>(a);
      set((s) => ({ attachments: [...s.attachments, rec] }));
      return rec.id;
    },
    removeAttachment: (id) => set((s) => ({ attachments: patch(s.attachments, id, (a) => (a.deletedAt === null ? tombstone(a) : a)) })),
    restoreAttachment: (id) => set((s) => ({ attachments: patch(s.attachments, id, (a) => unremove(a)) })),
    saveSketch: (id, noteId, strokes) =>
      set((s) =>
        s.sketches.some((k) => k.id === id)
          ? { sketches: patch(s.sketches, id, (k) => touch(k, { strokes })) }
          : { sketches: [...s.sketches, create<Sketch>({ id, noteId, strokes })] },
      ),
    setView: (view) => set({ view }),
    setSort: (kind, sort) => set((s) => ({ sorts: { ...s.sorts, [kind]: sort } })),
  }),
});
