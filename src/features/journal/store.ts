import { dropSeedStep, persisted } from '@/lib/store';
import { DAY, dayKey, startOfDay } from '@/features/cards/srs';

export type Mood = 'Good' | 'Okay' | 'Low';
export const MOODS: readonly Mood[] = ['Good', 'Okay', 'Low'];

/** One page a day, keyed by local day (2026-12-08). Photos stay on the phone as a local uri. */
export type Entry = { date: string; text: string; mood: Mood; prompt: string; photo?: string };

type JournalData = { entries: Record<string, Entry> };
type JournalActions = { save: (e: Entry) => void };

declare module '@/lib/store' {
  interface StoreDataMap {
    journal: JournalData;
  }
}

const PROMPTS = [
  'What made you smile today?',
  'What are you grateful for today?',
  'What did you learn today?',
  'Who made your day better?',
  'What would you do again tomorrow?',
  'What was hard today, and how did you handle it?',
  'What are you proud of today?',
];

/** The question of the day. Rotates daily. */
export function promptFor(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0).getTime();
  const n = Math.floor((startOfDay(date.getTime()) - start) / DAY);
  return PROMPTS[n % PROMPTS.length];
}

/** A fresh install: no pages. */
export const empty = (): JournalData => ({ entries: {} });

/** Nine sample pages from the Journal artboards: the last week and one a year ago. */
export const seed = (): JournalData => {
  const t = startOfDay();
  const ago = (d: number) => dayKey(t - d * DAY);
  const lastYear = () => { const d = new Date(t); d.setFullYear(d.getFullYear() - 1); return dayKey(d); };
  const rows: [string, Mood, string][] = [
    [ago(0), 'Good', 'Gym felt easy. Nani called and told the mango story again. Finished chapter four before bed.'],
    [ago(1), 'Good', 'Long walk after office with Kabir'],
    [ago(2), 'Low', 'Slept badly. Skipped lunch and felt it all day.'],
    [ago(3), 'Okay', 'Busy office day. Too many meetings.'],
    [ago(4), 'Good', 'Gym before work, then a quiet evening with a book.'],
    [ago(5), 'Good', 'New deadlift record at the gym.'],
    [ago(6), 'Okay', 'Rainy day. Stayed in and cleaned the room.'],
    [ago(7), 'Good', 'Back at the gym after a week. Felt strong.'],
    [lastYear(), 'Good', 'First day at the new gym'],
  ];
  return { entries: Object.fromEntries(rows.map(([date, mood, text]) => [date, { date, mood, text, prompt: PROMPTS[0] }])) };
};

export const useJournal = persisted('journal', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): JournalActions => ({
    save: (e) => set((s) => ({ entries: { ...s.entries, [e.date]: e } })),
  }),
});

/** Days in a row with a page, ending today (or yesterday if today is still blank). */
export function streak(entries: Record<string, Entry>) {
  let d = startOfDay();
  if (!entries[dayKey(d)]) d -= DAY;
  let n = 0;
  while (entries[dayKey(d)]) { n += 1; d -= DAY; }
  return n;
}
