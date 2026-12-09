import { persisted, uid } from './store';

/** Kinds match the rows on the Pings screen. */
export type PingKind = 'manifest' | 'wish' | 'medicine' | 'water' | 'streak' | 'refill' | 'sip' | 'recap' | 'squad' | 'cards';

export type InboxItem = {
  id: string;
  kind: PingKind;
  title: string;
  body: string;
  /** Display time, e.g. 'now', '9:40 pm', 'Sun'. */
  when: string;
  /** Artboard name the item opens. */
  to: string;
  read: boolean;
  /** Earlier than today. */
  earlier?: boolean;
};

type Inbox = {
  items: InboxItem[];
  push: (i: Omit<InboxItem, 'id' | 'read'>) => void;
  markAllRead: () => void;
  markRead: (id: string) => void;
};

const seed: InboxItem[] = [
  { id: 'a', kind: 'manifest', title: 'Manifest time. 3 of 3 today', body: 'Finish the 10 pm one and your flame lights up.', when: 'now', to: 'ManifestSession', read: false },
  { id: 'b', kind: 'wish', title: 'Rohan turns 27 at midnight', body: 'Wish is drafted. Sends at 12:00 am.', when: '9:40 pm', to: 'Midnight', read: false },
  { id: 'c', kind: 'refill', title: 'Refill radar: Davidoff Cool Water', body: 'About 10 days left. Bought 3 Oct for 2,450.', when: '6:00 pm', to: 'SupplyItem', read: false },
  { id: 'd', kind: 'water', title: 'Water check', body: '1.2 of 3 litres. Drink one glass now.', when: '4:00 pm', to: 'Water', read: false },
  { id: 'e', kind: 'recap', title: 'The recap is ready', body: 'Your week: 5 of 7 days on fire.', when: 'Sun', to: 'Report', read: true, earlier: true },
  { id: 'f', kind: 'medicine', title: 'Vitamin D taken', body: 'Logged at 9:02 am.', when: 'Sun', to: 'Medicine', read: true, earlier: true },
];

export const useInbox = persisted<Inbox>('inbox', (set) => ({
  items: seed,
  push: (i) => set((s) => ({ items: [{ ...i, id: uid(), read: false }, ...s.items] })),
  markAllRead: () => set((s) => ({ items: s.items.map((i) => ({ ...i, read: true })) })),
  markRead: (id) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, read: true } : i)) })),
}));
