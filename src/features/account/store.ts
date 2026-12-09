import { persisted } from '@/lib/store';

export type KidDeck = { id: string; name: string; cards: number; stars: number };
export type Kid = { id: string; name: string; flashCards: boolean; routine: boolean; decks: KidDeck[] };

type Account = {
  /** Habits follow local time when you travel. */
  travelTime: boolean;
  /** Time of the one-summary daily brief. */
  briefTime: string;
  /** Last cloud sync. Sync needs the backend; this is the last time it ran. */
  syncedAt: number;
  /** Last time an export was restored as a test. */
  exportTestedAt: number;
  kids: Kid[];
  set: (p: Partial<Pick<Account, 'travelTime' | 'briefTime' | 'syncedAt' | 'exportTestedAt'>>) => void;
  updateKid: (id: string, patch: Partial<Omit<Kid, 'id'>>) => void;
};

const MIN = 60e3;
const DAY = 864e5;

/** Seeded from the Settings and Kids artboards. */
export const useAccount = persisted<Account>('account', (set) => ({
  travelTime: true,
  briefTime: '7:00 am',
  syncedAt: Date.now() - 2 * MIN,
  exportTestedAt: Date.now() - 6 * DAY,
  kids: [
    {
      id: 'mira', name: 'Mira', flashCards: true, routine: true,
      decks: [
        { id: 'space', name: 'Space', cards: 4, stars: 12 },
        { id: 'times', name: 'Times tables', cards: 40, stars: 31 },
      ],
    },
  ],
  set: (p) => set(p),
  updateKid: (id, patch) => set((s) => ({ kids: s.kids.map((k) => (k.id === id ? { ...k, ...patch } : k)) })),
}));

/** '2 min ago', '6 days ago'. */
export function ago(t: number, now = Date.now()) {
  const m = Math.max(0, Math.round((now - t) / MIN));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} ${h === 1 ? 'hour' : 'hours'} ago`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? 'day' : 'days'} ago`;
}
