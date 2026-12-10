import { isV3 } from '@/features/learn-shape';
import { seedId } from '@/lib/id';
import { create, live, remove, touch, unremove, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted } from '@/lib/store';
import { now, addDays, dayKey, type Day, type Min, type Ms } from '@/lib/time';
import { dueIn, nextInterval, type Grade } from '@/features/cards/srs';
import { lookup, WORDS, type Level, type Word } from './list';
import { migrateWordsV3 } from './migrate';

export type Handled = null | 'knew' | 'new' | 'saved';

/** A saved word in the Word bank. It doubles as a Memory check card. */
export type WordSave = BaseRecord & {
  word: string;
  interval: number;
  dueDay: Day;
  source: 'drop' | 'search' | 'custom';
  /** The user's own word. `mean` is theirs. */
  custom?: { mean: string };
};
export type WordKnown = BaseRecord & { word: string };
export type WordDrop = BaseRecord & { day: Day; words: { word: string; handled: Handled }[] };
export type WordReview = BaseRecord & { word: string; day: Day; grade: Grade; intervalBefore: number; intervalAfter: number; dueBefore: Day };
export type WordPrefs = { level: Level; perDay: number; dropMin: Min; /** Answered "Get a daily word ping?". */ askedPing: boolean; /** Told that the drop time moved for quiet hours. */ quietNoted: boolean };

export type WordsData = { bank: WordSave[]; known: WordKnown[]; drops: WordDrop[]; reviews: WordReview[]; prefs: WordPrefs };

declare module '@/lib/store' {
  interface StoreDataMap {
    words: WordsData;
  }
}

const FIRST = ['Laconic', 'Ebullient', 'Equanimity'];

/** A fresh install: no saved words, Medium level, three a day at 8 am. */
export const empty = (): WordsData => ({
  bank: [], known: [], drops: [], reviews: [],
  prefs: { level: 'Medium', perDay: 3, dropMin: 480, askedPing: false, quietNoted: false },
});

/** The artboard's bank (46 saved, 29 locked in, 8 due now) and today's three-word drop. */
export const seed = (at: Ms): WordsData => {
  const today = dayKey(at);
  const rest = WORDS.map((w) => w.word).filter((w) => !FIRST.includes(w)).slice(0, 43);
  const row = (word: string, i: number, interval: number, dueDay: Day): WordSave =>
    create<WordSave>({ id: seedId('words', word.toLowerCase()), word, interval, dueDay, source: 'search' }, at - i);
  const bank: WordSave[] = [
    row('Laconic', 0, 0, today),
    row('Ebullient', 1, 3, addDays(today, 2)),
    row('Equanimity', 2, 7, addDays(today, 6)),
    ...rest.map((word, i) => {
      if (i < 7) return row(word, i + 3, i % 2 ? 3 : 1, addDays(today, -1));
      if (i < 14) return row(word, i + 3, i % 2 ? 7 : 3, addDays(today, (i % 3) + 1));
      return row(word, i + 3, i % 3 ? 14 : 30, addDays(today, (i % 10) + 2));
    }),
  ];
  const drop = create<WordDrop>({ id: seedId('words', `drop-${today}`), day: today, words: FIRST.map((word) => ({ word, handled: null })) }, at);
  return { ...empty(), bank, drops: [drop], prefs: { ...empty().prefs, level: 'Advanced', askedPing: true } };
};

export const lockedIn = (s: WordSave) => s.interval >= 14;

/** Words that may drop: not saved, not known, not in an earlier drop (a word you knew can come back after Reset known words). */
export function usedWords(d: WordsData): Set<string> {
  return new Set([
    ...live(d.bank).map((b) => b.word),
    ...live(d.known).map((k) => k.word),
    ...live(d.drops).flatMap((x) => x.words.filter((w) => w.handled !== 'knew').map((w) => w.word)),
  ]);
}

/** Pick `n` fresh words: the level first, then the others. */
export function pickWords(used: ReadonlySet<string>, level: Level, n: number): string[] {
  const fresh = WORDS.filter((w) => !used.has(w.word));
  return [...fresh.filter((w) => w.level === level), ...fresh.filter((w) => w.level !== level)].slice(0, n).map((w) => w.word);
}

/** What the next `n` days will drop, starting with `from`. A day that already has a drop keeps it. Pure. */
export function planDrops(d: WordsData, from: Day, n: number): { day: Day; words: { word: string; handled: Handled }[] }[] {
  const used = usedWords(d);
  const out: { day: Day; words: { word: string; handled: Handled }[] }[] = [];
  for (let i = 0; i < n; i++) {
    const day = addDays(from, i);
    const have = live(d.drops).find((x) => x.day === day);
    if (have) { out.push({ day, words: have.words }); continue; }
    const words = pickWords(used, d.prefs.level, d.prefs.perDay);
    words.forEach((w) => used.add(w));
    if (words.length) out.push({ day, words: words.map((word) => ({ word, handled: null })) });
  }
  return out;
}

/** The bundled entry for a word, or the user's own entry for it. */
export function wordInfo(word: string, bank: readonly WordSave[]): Word | undefined {
  const bundled = lookup(word);
  if (bundled) return bundled;
  const own = live(bank).find((b) => b.word.toLowerCase() === word.toLowerCase() && b.custom);
  return own?.custom ? { word: own.word, say: '', kind: '', mean: own.custom.mean, ex: '', level: 'Medium' } : undefined;
}

/** What `handle` changed, so Undo can put it back. */
export type HandleToken = { knownId?: string; saveId?: string; before: Handled };

export type WordsActions = {
  ensureDrop: (day?: Day) => void;
  /**
   * Save the drops for `from` and the next days (7 by default), so the dated pings name the words
   * each day really shows, even if the app is not opened in between (spec Words item 7).
   */
  planAhead: (from?: Day, n?: number) => void;
  toggleSave: (word: string, source?: WordSave['source']) => { added: boolean; id: string } | null;
  restoreSave: (id: string) => void;
  addCustom: (word: string, mean: string) => WordSave | null;
  handle: (day: Day, word: string, h: Exclude<Handled, null>) => HandleToken;
  undoHandle: (day: Day, word: string, token: HandleToken) => void;
  resetKnown: () => void;
  grade: (word: string, grade: Grade) => WordReview | null;
  undoGrade: (reviewId: string) => void;
  setLevel: (l: Level) => void;
  setPerDay: (n: number) => void;
  setDropMin: (m: Min) => void;
  setPrefs: (p: Partial<WordPrefs>) => void;
};

export const useWords = persisted('words', {
  version: 3,
  empty,
  seed,
  migrations: { 2: dropSeedStep(() => seed(now()), empty, ['createdAt', 'updatedAt']), 3: (old, ctx) => (isV3(old) ? old : migrateWordsV3(old, ctx.now)) as never },
  actions: (set, get): WordsActions => ({
    ensureDrop: (day = dayKey()) => {
      const d = get();
      if (live(d.drops).some((x) => x.day === day)) return;
      const words = pickWords(usedWords(d), d.prefs.level, d.prefs.perDay);
      if (!words.length) return;
      set((s) => ({ drops: [...s.drops, create<WordDrop>({ day, words: words.map((word) => ({ word, handled: null })) })] }));
    },
    planAhead: (from = dayKey(), n = 7) => {
      const d = get();
      const have = new Set(live(d.drops).map((x) => x.day));
      const add = planDrops(d, from, n).filter((x) => !have.has(x.day)).map((x) => create<WordDrop>({ day: x.day, words: x.words }));
      if (add.length) set((s) => ({ drops: [...s.drops, ...add] }));
    },
    toggleSave: (word, source = 'search') => {
      const have = live(get().bank).find((b) => b.word === word);
      if (have) {
        set((s) => ({ bank: s.bank.map((b) => (b.id === have.id ? remove(b) : b)) }));
        return { added: false, id: have.id };
      }
      const row = create<WordSave>({ word, interval: 0, dueDay: dayKey(), source });
      set((s) => ({ bank: [row, ...s.bank], known: s.known.map((k) => (k.word === word && k.deletedAt === null ? remove(k) : k)) }));
      return { added: true, id: row.id };
    },
    restoreSave: (id) => set((s) => ({ bank: s.bank.map((b) => (b.id === id ? unremove(b) : b)) })),
    addCustom: (word, mean) => {
      const w = word.trim();
      const m = mean.trim();
      if (!w || !m || live(get().bank).some((b) => b.word.toLowerCase() === w.toLowerCase())) return null;
      const row = create<WordSave>({ word: w, interval: 0, dueDay: dayKey(), source: 'custom', custom: { mean: m } });
      set((s) => ({ bank: [row, ...s.bank] }));
      return row;
    },
    handle: (day, word, h) => {
      const d = get();
      const drop = live(d.drops).find((x) => x.day === day);
      const before = drop?.words.find((w) => w.word === word)?.handled ?? null;
      const token: HandleToken = { before };
      let bank = d.bank;
      let known = d.known;
      const saved = live(bank).some((b) => b.word === word);
      if (h === 'knew' && !saved) {
        const k = create<WordKnown>({ word });
        known = [...known, k];
        token.knownId = k.id;
      }
      if (h === 'new' && !saved) {
        const s = create<WordSave>({ word, interval: 0, dueDay: dayKey(), source: 'drop' });
        bank = [s, ...bank];
        token.saveId = s.id;
      }
      set((s) => ({
        bank, known,
        drops: s.drops.map((x) => (x.id === drop?.id ? touch(x, { words: x.words.map((w) => (w.word === word ? { ...w, handled: h } : w)) }) : x)),
      }));
      return token;
    },
    undoHandle: (day, word, token) =>
      set((s) => ({
        known: s.known.map((k) => (k.id === token.knownId ? remove(k) : k)),
        bank: s.bank.map((b) => (b.id === token.saveId ? remove(b) : b)),
        drops: s.drops.map((x) => (x.day === day && x.deletedAt === null ? touch(x, { words: x.words.map((w) => (w.word === word ? { ...w, handled: token.before } : w)) }) : x)),
      })),
    resetKnown: () => set((s) => ({ known: s.known.map((k) => (k.deletedAt === null ? remove(k) : k)) })),
    grade: (word, grade) => {
      const row = live(get().bank).find((b) => b.word === word);
      if (!row) return null;
      const today = dayKey();
      const interval = nextInterval(row.interval, grade);
      const review = create<WordReview>({ word, day: today, grade, intervalBefore: row.interval, intervalAfter: interval, dueBefore: row.dueDay });
      set((s) => ({
        reviews: [...s.reviews, review],
        bank: s.bank.map((b) => (b.id === row.id ? touch(b, { interval, dueDay: dueIn(interval, today) }) : b)),
      }));
      return review;
    },
    undoGrade: (reviewId) => {
      const r = get().reviews.find((x) => x.id === reviewId);
      if (!r) return;
      set((s) => ({
        reviews: s.reviews.map((x) => (x.id === reviewId ? remove(x) : x)),
        bank: s.bank.map((b) => (b.word === r.word && b.deletedAt === null ? touch(b, { interval: r.intervalBefore, dueDay: r.dueBefore }) : b)),
      }));
    },
    setLevel: (level) => {
      set((s) => ({ prefs: { ...s.prefs, level } }));
      replanLater(set, get);
    },
    setPerDay: (n) => {
      const perDay = Math.min(5, Math.max(1, Math.round(n)));
      const d = get();
      const today = dayKey();
      const drop = live(d.drops).find((x) => x.day === today);
      set((s) => ({ prefs: { ...s.prefs, perDay } }));
      if (drop && perDay > drop.words.length) {
        const more = pickWords(usedWords(get()), d.prefs.level, perDay - drop.words.length);
        if (more.length) set((s) => ({ drops: s.drops.map((x) => (x.id === drop.id ? touch(x, { words: [...x.words, ...more.map((word) => ({ word, handled: null as Handled }))] }) : x)) }));
      }
      replanLater(set, get);
    },
    setDropMin: (dropMin) => set((s) => ({ prefs: { ...s.prefs, dropMin } })),
    setPrefs: (p) => set((s) => ({ prefs: { ...s.prefs, ...p } })),
  }),
});

/**
 * After a level or words-a-day change: drop the planned days after today that nobody has touched
 * yet and plan them again with the new settings. Today's drop stays as it is.
 */
function replanLater(set: (fn: (s: WordsData) => Partial<WordsData>) => void, get: () => WordsData & WordsActions): void {
  const today = dayKey();
  const later = (x: WordDrop) => x.deletedAt === null && x.day > today && x.words.every((w) => w.handled === null);
  if (!get().drops.some(later)) return;
  set((s) => ({ drops: s.drops.filter((x) => !later(x)) }));
  get().planAhead(addDays(today, 1), 6);
}

export const dueWords = (bank: readonly WordSave[], today: Day = dayKey()): WordSave[] =>
  live(bank).filter((b) => b.dueDay <= today).sort((a, b) => (a.dueDay < b.dueDay ? -1 : a.dueDay > b.dueDay ? 1 : a.createdAt - b.createdAt));
