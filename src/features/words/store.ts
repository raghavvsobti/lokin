import { cancel, scheduleDaily } from '@/lib/notify';
import { dropSeedStep, persisted } from '@/lib/store';
import { DAY, dayKey, dueIn, isDue, nextInterval, startOfDay, type Grade } from '@/features/cards/srs';
import { WORDS, type Level } from './list';

/** A saved word in the Word bank. It doubles as a Memory check card. */
export type Saved = { word: string; saved: number; interval: number; due: number };

type WordsData = {
  bank: Saved[];
  /** Words you said you already knew. They never drop again. */
  known: string[];
  /** The daily drop, by day key. */
  drops: Record<string, string[]>;
  level: Level;
  perDay: number;
  dropTime: string;
  notifId: string | null;
};
type WordsActions = {
  ensureDrop: () => void;
  toggleSave: (word: string) => void;
  markKnown: (word: string) => void;
  rate: (word: string, grade: Grade) => void;
  setLevel: (l: Level) => void;
  setPerDay: (n: number) => void;
  scheduleDrop: () => Promise<void>;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    words: WordsData;
  }
}

const FIRST = ['Laconic', 'Ebullient', 'Equanimity'];

/** First-run bank from the artboard: 46 saved, 29 locked in, 8 due now. */
function seedBank(): Saved[] {
  const today = startOfDay();
  const rest = WORDS.map((w) => w.word).filter((w) => !FIRST.includes(w)).slice(0, 43);
  const out: Saved[] = [
    { word: 'Laconic', saved: today + 3, interval: 0, due: today },
    { word: 'Ebullient', saved: today + 2, interval: 3, due: today + 2 * DAY },
    { word: 'Equanimity', saved: today + 1, interval: 7, due: today + 6 * DAY },
  ];
  rest.forEach((word, i) => {
    const saved = today - (i + 1) * DAY;
    if (i < 7) out.push({ word, saved, interval: i % 2 ? 3 : 1, due: today - DAY });
    else if (i < 14) out.push({ word, saved, interval: i % 2 ? 7 : 3, due: today + ((i % 3) + 1) * DAY });
    else out.push({ word, saved, interval: i % 3 ? 14 : 30, due: today + ((i % 10) + 2) * DAY });
  });
  return out;
}

export const lockedIn = (s: Saved) => s.interval >= 14;

/** A fresh install: no saved words, advanced level, three a day at 8 am. */
export const empty = (): WordsData => ({ bank: [], known: [], drops: {}, level: 'Advanced', perDay: 3, dropTime: '8:00 am', notifId: null });

/** The artboard's bank (46 saved) and today's three-word drop. */
export const seed = (): WordsData => ({ bank: seedBank(), known: [], drops: { [dayKey()]: FIRST }, level: 'Advanced', perDay: 3, dropTime: '8:00 am', notifId: null });

export const useWords = persisted('words', {
  version: 2,
  empty,
  seed,
  // The v1 seed dated every word from install day.
  migrations: { 2: dropSeedStep(seed, empty, ['saved', 'due']) },
  actions: (set, get): WordsActions => ({
    ensureDrop: () => {
      const key = dayKey();
      const s = get();
      if (s.drops[key]?.length) return;
      const used = new Set([...s.bank.map((b) => b.word), ...s.known, ...Object.values(s.drops).flat()]);
      const fresh = WORDS.filter((w) => !used.has(w.word));
      const pick = [...fresh.filter((w) => w.level === s.level), ...fresh.filter((w) => w.level !== s.level)].slice(0, s.perDay).map((w) => w.word);
      set({ drops: { ...s.drops, [key]: pick } });
    },
    toggleSave: (word) =>
      set((s) =>
        s.bank.some((b) => b.word === word)
          ? { bank: s.bank.filter((b) => b.word !== word) }
          : { bank: [{ word, saved: Date.now(), interval: 0, due: startOfDay() }, ...s.bank], known: s.known.filter((k) => k !== word) },
      ),
    markKnown: (word) => set((s) => ({ known: s.known.includes(word) ? s.known : [...s.known, word] })),
    rate: (word, grade) =>
      set((s) => ({
        bank: s.bank.map((b) => {
          if (b.word !== word) return b;
          const interval = nextInterval(b.interval, grade);
          return { ...b, interval, due: dueIn(interval) };
        }),
      })),
    setLevel: (level) => {
      // A new level applies from the next drop. Today's drop stays as it is.
      set({ level });
    },
    setPerDay: (perDay) => set({ perDay }),
    scheduleDrop: async () => {
      const s = get();
      await cancel(s.notifId);
      const id = await scheduleDaily('cards', 'Word drop', `${s.perDay} new words are here.`, s.dropTime, 'Words');
      set({ notifId: id });
    },
  }),
});

export const dueWords = (bank: Saved[]) => bank.filter((b) => isDue(b.due));
