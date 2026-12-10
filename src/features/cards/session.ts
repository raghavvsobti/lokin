import { create } from 'zustand';

import type { Day } from '@/lib/time';

/**
 * What only lasts for this sitting on Brain: cards marked Forgot come back at the end of the session, once.
 * Not saved. A new day starts a new session.
 */
type Session = {
  day: Day | null;
  /** Cards to show again at the end, oldest first. */
  requeue: string[];
  /** Cards already brought back once today. They go to tomorrow the second time. */
  once: string[];
  open: (day: Day) => void;
  later: (id: string) => void;
  clear: (id: string) => void;
  reset: () => void;
};

export const useCardSession = create<Session>((set, get) => ({
  day: null,
  requeue: [],
  once: [],
  open: (day) => {
    if (get().day !== day) set({ day, requeue: [], once: [] });
  },
  later: (id) => set((s) => (s.once.includes(id) ? s : { requeue: [...s.requeue, id], once: [...s.once, id] })),
  clear: (id) => set((s) => ({ requeue: s.requeue.filter((x) => x !== id) })),
  reset: () => set({ day: null, requeue: [], once: [] }),
}));
