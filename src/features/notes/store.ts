import { dropSeedStep, persisted, uid } from '@/lib/store';
import { now as clockNow, type Ms } from '@/lib/time';

export type TextStyleName = 'Title' | 'Heading' | 'Body' | 'Mono';
export type Mark = 'Bold' | 'Italic' | 'Underline' | 'Strike' | 'Highlight';
export type ListStyle = 'Bullets' | 'Numbers' | 'Quote';

export type CheckItem = { id: string; text: string; done: boolean };

export type Block =
  | { id: string; type: 'text'; text: string; style: TextStyleName; marks: Mark[]; list?: ListStyle; collapsed?: boolean }
  | { id: string; type: 'check'; items: CheckItem[] }
  | { id: string; type: 'table'; rows: string[][] }
  | { id: string; type: 'file'; name: string; uri: string; info: string }
  | { id: string; type: 'image'; uri: string; caption: string }
  | { id: string; type: 'audio'; uri: string; secs: number }
  | { id: string; type: 'link'; noteId: string };

export type TextBlock = Extract<Block, { type: 'text' }>;

/** One pen stroke on a sketch, in the sketch's 358 x 560 space. */
export type Stroke = { d: string; color: string; width: number; opacity?: number };

export type Note = {
  id: string;
  title: string;
  folder: string | null;
  tags: string[];
  pinned: boolean;
  locked: boolean;
  shared: boolean;
  blocks: Block[];
  sketch?: Stroke[];
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
};

export type FolderColor = 'lime' | 'lav' | 'pink' | 'yellow';
export type Folder = { id: string; name: string; color: FolderColor };

const DAY = 86400000;
export const BIN_DAYS = 30;

/* ---------- seed ---------- */

const t = (text: string, style: TextStyleName = 'Body'): Block => ({ id: uid(), type: 'text', text, style, marks: [] });
const ck = (items: [string, boolean][]): Block => ({ id: uid(), type: 'check', items: items.map(([text, done]) => ({ id: uid(), text, done })) });

const BALCONY: Stroke[] = [
  { d: 'M34 92c90-6 200 4 290-2 4 120-4 250 2 366-100 6-196-4-292 2-6-120 4-250 0-366z', color: '#1d1d1f', width: 5 },
  { d: 'M200 300c30-4 60 2 84 0 2 26-2 52 0 80-28 4-56-2-84 0 0-28 2-54 0-80zM204 296c-2-20 0-38 2-52 26-2 50 0 74 0 2 16 2 34 2 52', color: '#1d1d1f', width: 5 },
  { d: 'M70 220c16-4 36-2 50 0l-8 48c-12 2-24 2-34 0zM94 216c-2-26-18-40-30-44M96 216c0-30 10-50 26-58M95 214c-2-28 0-50 2-70', color: '#6b4eff', width: 5 },
  { d: 'M70 390c16-4 36-2 50 0l-8 44c-12 2-24 2-34 0zM94 386c-4-22-16-32-28-36M96 386c2-24 12-38 24-42', color: '#6b4eff', width: 5 },
  { d: 'M236 150c20-14 52-8 56 10s-30 28-52 18-20-22-4-28z', color: '#ff6a13', width: 5 },
];

type Seed = Partial<Note> & { title: string; blocks: Block[]; when: number };

/* ---------- store ---------- */

type NotesData = {
  notes: Note[];
  folders: Folder[];
  /** List or gallery on NoteList. */
  view: 'List' | 'Gallery';
};
type NotesActions = {
  create: (folder?: string | null, id?: string) => string;
  update: (id: string, p: Partial<Note>) => void;
  setBlocks: (id: string, fn: (b: Block[]) => Block[]) => void;
  updateBlock: (id: string, blockId: string, p: Partial<Block>) => void;
  toggleItem: (id: string, blockId: string, itemId: string) => void;
  remove: (id: string) => void;
  restore: (id: string) => void;
  /** Gone for good. */
  destroy: (id: string) => void;
  /** Empties the bin of notes older than 30 days. */
  purge: () => void;
  addFolder: (name: string) => string;
  setView: (v: 'List' | 'Gallery') => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    notes: NotesData;
  }
}

const COLORS: FolderColor[] = ['lime', 'lav', 'pink', 'yellow'];

/** A fresh install: no notes, no folders. */
export const empty = (): NotesData => ({ notes: [], folders: [], view: 'List' });

/** 26 sample notes in three folders and three in the bin, from the Notes artboards. */
export const seed = (now: Ms = clockNow()): NotesData => {
  const at = (daysAgo: number, h: number, m: number) => {
    const d = new Date(now - daysAgo * DAY);
    d.setHours(h, m, 0, 0);
    return Math.min(d.getTime(), now - 60000 * (daysAgo + 1));
  };
  /** Most recent given weekday (0 Sunday) strictly before today. */
  const lastWeekday = (wd: number, h: number) => {
    const back = ((new Date(now).getDay() - wd + 7) % 7) || 7;
    return at(back, h, 0);
  };
  const seeds: Seed[] = [
    {
      title: 'Mumbai trip', pinned: true, tags: ['trip'], when: now - 3 * 60000,
      blocks: [
        t('Two nights. Pack light. Save room for vada pav.'),
        ck([['Book cab to airport', true], ['Print ticket', true], ['Pack charger', false], ['Call Asha', false], ['Download a movie', false]]),
        { id: uid(), type: 'table', rows: [['Day', 'Plan'], ['Monday', 'Land, dinner with Asha'], ['Tuesday', 'Gym, meetings']] },
        { id: uid(), type: 'file', name: 'Hotel booking, scanned', uri: '', info: '2 pages' },
      ],
    },
    { title: 'Sunday family quiz', folder: 'ideas', when: at(0, 21, 12), blocks: [t('Use the flash cards'), t('Rounds: capitals, Bollywood songs, old family photos. Winner picks Sunday lunch.')] },
    { title: 'Trainer tips', folder: 'gym', when: at(0, 8, 5), blocks: [t('Slow down on squats'), t('Three seconds down, pause, drive up. Knees out. Breathe before each rep.')] },
    { title: 'Locked note', locked: true, when: lastWeekday(0, 10), blocks: [t('Bank locker number and nominee details.')] },
    { title: 'Balcony plan', folder: 'home', when: lastWeekday(5, 18), blocks: [], sketch: BALCONY },

    { title: 'Water tank alert app', folder: 'ideas', when: at(9, 22, 10), blocks: [t('A float sensor in the building tank pings everyone before it runs dry.')] },
    { title: 'Podcast with Kabir', folder: 'ideas', when: at(11, 23, 40), blocks: [t('Ten episodes on first jobs. Record on Sundays.')] },
    { title: 'Birthday surprise for Maa', folder: 'ideas', tags: ['gifts'], when: at(13, 20, 0), blocks: [ck([['Order the cake', true], ['Call her school friends', false], ['Print the old photos', false]])] },
    { title: 'Short film idea', folder: 'ideas', when: at(16, 1, 15), blocks: [t('Two strangers share an umbrella across one Mumbai monsoon evening.')] },
    { title: 'Café name ideas', folder: 'ideas', when: at(19, 19, 30), blocks: [t('Second Cup. Chai Theory. The Slow Pour.')] },
    { title: 'Weekend side project', folder: 'ideas', tags: ['work'], when: at(23, 11, 0), blocks: [t('A tiny site that turns a grocery bill photo into a list.')] },
    { title: 'Gift ideas for Asha', folder: 'ideas', tags: ['gifts'], when: at(27, 21, 5), blocks: [ck([['Pottery class voucher', false], ['Kindle cover', false], ['Handwritten letter', true]])] },
    { title: 'One year of notes', folder: 'ideas', tags: ['work'], when: at(34, 9, 45), blocks: [t('What worked: small habits, one list, no guilt.')] },

    { title: 'Push day numbers', folder: 'gym', when: at(8, 7, 30), blocks: [{ id: uid(), type: 'table', rows: [['Lift', 'Weight'], ['Bench', '60 kg x 8'], ['Shoulder press', '22 kg x 10']] }] },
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
    { title: 'Old shopping list', when: at(12, 10, 0), deletedAt: now - 2 * DAY, blocks: [ck([['Soap', true], ['Bulbs', true]])] },
    { title: 'Draft wish for Rohan', when: at(20, 21, 0), deletedAt: now - 5 * DAY, blocks: [t('Happy birthday bro, have the best year yet.')] },
    { title: 'Random thoughts', when: at(30, 1, 0), deletedAt: now - 9 * DAY, blocks: [t('Maybe learn the guitar this winter.')] },
  ];

  function build(s: Seed): Note {
    const { when, ...rest } = s;
    return { id: uid(), folder: null, tags: [], pinned: false, locked: false, shared: false, createdAt: when, updatedAt: when, ...rest };
  }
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

export const useNotes = persisted('notes', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty, ['id', 'createdAt', 'updatedAt', 'deletedAt']) },
  actions: (set): NotesActions => ({
    create: (folder = null, id = uid()) => {
      const ts = Date.now();
      const note: Note = { id, title: '', folder, tags: [], pinned: false, locked: false, shared: false, blocks: [{ id: uid(), type: 'text', text: '', style: 'Body', marks: [] }], createdAt: ts, updatedAt: ts };
      set((s) => ({ notes: [note, ...s.notes] }));
      return id;
    },
    update: (id, p) => set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...p, updatedAt: Date.now() } : n)) })),
    setBlocks: (id, fn) => set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, blocks: fn(n.blocks), updatedAt: Date.now() } : n)) })),
    updateBlock: (id, blockId, p) =>
      set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, updatedAt: Date.now(), blocks: n.blocks.map((b) => (b.id === blockId ? ({ ...b, ...p } as Block) : b)) } : n)) })),
    toggleItem: (id, blockId, itemId) =>
      set((s) => ({
        notes: s.notes.map((n) =>
          n.id !== id ? n : {
            ...n,
            updatedAt: Date.now(),
            blocks: n.blocks.map((b) => (b.id === blockId && b.type === 'check' ? { ...b, items: b.items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) } : b)),
          },
        ),
      })),
    remove: (id) => set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, deletedAt: Date.now(), pinned: false } : n)) })),
    restore: (id) => set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, deletedAt: undefined } : n)) })),
    destroy: (id) => set((s) => ({ notes: s.notes.filter((n) => n.id !== id) })),
    purge: () => set((s) => ({ notes: s.notes.filter((n) => !n.deletedAt || Date.now() - n.deletedAt < BIN_DAYS * DAY) })),
    addFolder: (name) => {
      const id = uid();
      set((s) => ({ folders: [...s.folders, { id, name, color: COLORS[(s.folders.length + 1) % COLORS.length] }] }));
      return id;
    },
    setView: (view) => set({ view }),
  }),
});
