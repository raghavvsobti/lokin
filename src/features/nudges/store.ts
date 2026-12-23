import type { Mood } from '@/features/flame/mood';
import { persisted } from '@/lib/store';
import type { Day, Min, Ms } from '@/lib/time';

/** Minutes before a habit starts that the heads-up rings. 0 is off. */
export type HabitLead = 0 | 5 | 10;
/** Must match `WordTimes` in the words planners. */
export type WordTimes = 1 | 3 | 4;
export const WORD_TIMES: readonly WordTimes[] = [1, 3, 4];
export const LEADS: readonly HabitLead[] = [0, 5, 10];

/** How the pings talk. Cheeky is the default. */
export type Tone = 'Gentle' | 'Cheeky' | 'Savage';
export const TONES: readonly Tone[] = ['Gentle', 'Cheeky', 'Savage'];

/** A ping the person acted on within 30 minutes. Spark reads the days. */
export type Answered = { day: Day; kind: string; key: string; at: Ms };
/** The home screen icon: the plain one, or one of the flame's moods. */
export type IconPick = 'default' | Mood;
export const ANSWERED_KEEP = 400;

/** The timing of the pings that arrive on their own. A time of `null` means off. */
export type NudgesData = {
  /** Heads-up before each habit starts. */
  habitLead: HabitLead;
  /** The evening journal reminder. */
  journalAt: Min | null;
  /** The morning manifest ping for someone with no session times of their own. */
  manifestAt: Min | null;
  /** Vocabulary reminders a day. 1 is the single drop. */
  wordTimes: WordTimes;
  /** Pings at 1:11, 4:44 and 11:11 with an affirmation. */
  angel: boolean;
  /** Extra affirmation pings a day. */
  affirmPerDay: 0 | 3 | 6;
  /** Gentle, Cheeky or Savage. Missing on an older save: it reads as Cheeky. */
  tone: Tone;
  /** Pings acted on within 30 minutes, newest last. At most `ANSWERED_KEEP`. */
  answered: Answered[];
  /** Mood app icon switch. Off by default. Device only. */
  iconOn: boolean;
  /** The icon the phone shows now, as Betterish last set it. Device only. */
  iconPick: IconPick;
  /** The day of the last switches and how many there were that day. Device only. */
  iconDay: Day | '';
  iconSwitches: number;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    nudges: NudgesData;
  }
}

/** A fresh account: a heads-up 10 minutes ahead, journal at 9 pm, manifest at 7:30 am. */
export const empty = (): NudgesData => ({
  habitLead: 10, journalAt: 1260, manifestAt: 450, wordTimes: 3, angel: true, affirmPerDay: 3,
  tone: 'Cheeky', answered: [], iconOn: false, iconPick: 'default', iconDay: '', iconSwitches: 0,
});

/** Sample: the same shape with the journal a little later. */
export const seed = (_at: Ms): NudgesData => ({ ...empty(), journalAt: 1290 });

export const useNudges = persisted('nudges', {
  version: 2,
  empty,
  seed,
  sync: 'doc',
  local: ['iconOn', 'iconPick', 'iconDay', 'iconSwitches'],
  actions: (set) => ({
    setHabitLead: (habitLead: HabitLead) => set({ habitLead }),
    setJournalAt: (journalAt: Min | null) => set({ journalAt }),
    setWordTimes: (wordTimes: WordTimes) => set({ wordTimes }),
    setManifestAt: (manifestAt: Min | null) => set({ manifestAt }),
    setTone: (tone: Tone) => set({ tone }),
    setAngel: (angel: boolean) => set({ angel }),
    setAffirmPerDay: (affirmPerDay: 0 | 3 | 6) => set({ affirmPerDay }),
    setIconOn: (iconOn: boolean) => set({ iconOn }),
    /** Note that the icon was switched to `pick` on `day`. The count restarts each day. Going back to the plain icon is not counted. */
    noteIcon: (pick: IconPick, day: Day, counted = true) =>
      set((d) => ({ iconPick: pick, iconDay: day, iconSwitches: d.iconDay === day ? d.iconSwitches + (counted ? 1 : 0) : counted ? 1 : 0 })),
    /** Remember pings acted on. A ping already there (same key and day) is kept once. */
    addAnswered: (list: readonly Answered[]) =>
      set((d) => ({ answered: [...d.answered, ...list.filter((a) => !d.answered.some((x) => x.key === a.key && x.day === a.day))].slice(-ANSWERED_KEEP) })),
  }),
});
