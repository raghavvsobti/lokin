import { isV3 } from '@/features/learn-shape';
import { seedId } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create, live, remove, touch, unremove, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted } from '@/lib/store';
import { now, addDays, dayKey, diffDays, yearlyDay, parseDay, type Day, type Ms } from '@/lib/time';
import { migrateJournalV3 } from './migrate';

export type Mood = 'Good' | 'Okay' | 'Low';
export const MOODS: readonly Mood[] = ['Good', 'Okay', 'Low'];

/** One page a day, keyed by local day. `promptId` fixes the question the page was written under. */
export type JournalEntry = BaseRecord & {
  day: Day;
  text: string;
  mood: Mood | null;
  promptId: number;
  /** A photo copied into the app's own folder (D20). Stays on the phone. */
  photo?: MediaRef;
  /** A photo path kept from before v3. */
  legacyPhoto?: string;
};

export type JournalData = { entries: JournalEntry[] };

declare module '@/lib/store' {
  interface StoreDataMap {
    journal: JournalData;
  }
}

export const PROMPTS = [
  'What made you smile today?',
  'What are you grateful for today?',
  'What did you learn today?',
  'Who made your day better?',
  'What would you do again tomorrow?',
  'What was hard today, and how did you handle it?',
  'What are you proud of today?',
] as const;

export const MAX_TEXT = 20_000;

/** The question's number for a day. Counts days from a fixed day, so 31 Dec to 1 Jan keeps rolling. */
export const promptIdFor = (day: Day): number => ((diffDays('1970-01-01', day) % PROMPTS.length) + PROMPTS.length) % PROMPTS.length;

export const promptText = (id: number): string => PROMPTS[((id % PROMPTS.length) + PROMPTS.length) % PROMPTS.length];

/** A fresh install: no pages. */
export const empty = (): JournalData => ({ entries: [] });

/** Nine sample pages from the Journal artboards: the last week and one a year ago. */
export const seed = (at: Ms): JournalData => {
  const today = dayKey(at);
  const { y, m, d } = parseDay(today);
  const rows: [Day, Mood, string][] = [
    [today, 'Good', 'Gym felt easy. Nani called and told the mango story again. Finished chapter four before bed.'],
    [addDays(today, -1), 'Good', 'Long walk after office with Kabir'],
    [addDays(today, -2), 'Low', 'Slept badly. Skipped lunch and felt it all day.'],
    [addDays(today, -3), 'Okay', 'Busy office day. Too many meetings.'],
    [addDays(today, -4), 'Good', 'Gym before work, then a quiet evening with a book.'],
    [addDays(today, -5), 'Good', 'New deadlift record at the gym.'],
    [addDays(today, -6), 'Okay', 'Rainy day. Stayed in and cleaned the room.'],
    [addDays(today, -7), 'Good', 'Back at the gym after a week. Felt strong.'],
    [yearlyDay(y - 1, m, d, 'feb28'), 'Good', 'First day at the new gym'],
  ];
  return { entries: rows.map(([day, mood, text]) => create<JournalEntry>({ id: seedId('journal', day), day, mood, text, promptId: promptIdFor(day) }, at)) };
};

export type JournalActions = {
  /** Write a page. Does nothing for a page with no text, no mood and no photo that does not exist yet. */
  saveDay: (day: Day, patch: Partial<Pick<JournalEntry, 'text' | 'mood' | 'photo' | 'promptId'>>) => JournalEntry | null;
  removeEntry: (id: string) => void;
  restoreEntry: (id: string) => void;
};

export const useJournal = persisted('journal', {
  version: 3,
  empty,
  seed,
  migrations: { 2: dropSeedStep(() => seed(now()), empty, ['createdAt', 'updatedAt']), 3: (old, ctx) => (isV3(old) ? old : migrateJournalV3(old, ctx.now)) as never },
  media: (d) => d.entries.flatMap((e) => (e.photo ? [e.photo] : [])),
  actions: (set, get): JournalActions => ({
    saveDay: (day, patch) => {
      const have = live(get().entries).find((e) => e.day === day);
      if (have) {
        const next = touch(have, patch);
        set((s) => ({ entries: s.entries.map((e) => (e.id === have.id ? next : e)) }));
        return next;
      }
      const blank = !(patch.text ?? '').trim() && !patch.mood && !patch.photo;
      if (blank) return null;
      const row = create<JournalEntry>({ day, text: patch.text ?? '', mood: patch.mood ?? null, promptId: patch.promptId ?? promptIdFor(day), photo: patch.photo });
      set((s) => ({ entries: [...s.entries, row] }));
      return row;
    },
    removeEntry: (id) => set((s) => ({ entries: s.entries.map((e) => (e.id === id ? remove(e) : e)) })),
    restoreEntry: (id) => set((s) => ({ entries: s.entries.map((e) => (e.id === id ? unremove(e) : e)) })),
  }),
});

/** A page counts for the Brain dump streak only when its text is not blank. */
export const counted = (e: JournalEntry): boolean => e.deletedAt === null && e.text.trim().length > 0;

/**
 * Days in a row with a counted page, ending today, or ending yesterday when today is still blank.
 * Walks day keys with `addDays`, so a 23 or 25 hour day counts once.
 */
export function streak(entries: readonly JournalEntry[], today: Day): number {
  const days = new Set(entries.filter(counted).map((e) => e.day));
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) { n += 1; d = addDays(d, -1); }
  return n;
}

/** The day a year before. 29 February goes to 28 February. */
export function yearAgo(day: Day): Day {
  const { y, m, d } = parseDay(day);
  return yearlyDay(y - 1, m, d, 'feb28');
}
