import { dayKey } from '@/features/manifest/time';
import { dropSeedStep, persisted } from '@/lib/store';

export type Skill = { id: string; name: string; hours: number; target: number };
export type Topic = { id: string; title: string; mins: number; /** Day it was learned, if done. */ doneOn?: string };

type GrowData = {
  skills: Skill[];
  topics: Topic[];
  /** Day the manifestation was said out loud on Level up. */
  saidOn: string;
};
type GrowActions = {
  toggleSaid: () => void;
  /** Mark a topic learned today, or undo it. */
  toggleLearned: (id: string) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    grow: GrowData;
  }
}

/** A fresh install: no skills, no topics. */
export const empty = (): GrowData => ({ skills: [], topics: [], saidOn: '' });

/** Sample skills and topics from the Grow artboard. */
export const seed = (): GrowData => ({
  skills: [
    { id: 'guitar', name: 'Guitar', hours: 12, target: 20 },
    { id: 'cooking', name: 'Cooking', hours: 7, target: 20 },
    { id: 'spanish', name: 'Spanish', hours: 4, target: 20 },
  ],
  topics: [
    { id: 't1', title: 'How do planes stay up?', mins: 10 },
    { id: 't2', title: 'Why is the sky blue?', mins: 5 },
    { id: 't3', title: 'How does compound interest work?', mins: 10 },
    { id: 't4', title: 'What makes bread rise?', mins: 5 },
    { id: 't5', title: 'How do vaccines train the body?', mins: 15 },
  ],
  saidOn: '',
});

export const useGrow = persisted('grow', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): GrowActions => ({
    toggleSaid: () => set((s) => ({ saidOn: s.saidOn === dayKey() ? '' : dayKey() })),
    toggleLearned: (id) =>
      set((s) => ({ topics: s.topics.map((t) => (t.id === id ? { ...t, doneOn: t.doneOn ? undefined : dayKey() } : t)) })),
  }),
});

/** One pick a day: the topic learned today, else the first not yet learned. */
export function todaysPick(topics: readonly Topic[]): Topic | undefined {
  const today = dayKey();
  return topics.find((t) => t.doneOn === today) ?? topics.find((t) => !t.doneOn);
}
