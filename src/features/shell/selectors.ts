import { selectUnread } from '@/lib/inbox';
import { PING_ROWS } from '@/lib/notify/kinds';
import { defineStat, registerStats, stat } from '@/lib/stats';

declare module '@/lib/stats' {
  interface StatMap {
    'inbox.unread': { arg: void; value: number };
    'pings.onCount': { arg: void; value: number };
    'shell.tabDots': { arg: void; value: { squad: boolean; glow: boolean; brain: boolean; stash: boolean } };
  }
}

/** A stat another feature owns, read as a yes or no. No data counts as no. */
const has = (v: unknown): boolean => (Array.isArray(v) ? v.length > 0 : typeof v === 'number' ? v > 0 : v != null);
const safe = (read: () => unknown): boolean => {
  try {
    return has(read());
  } catch {
    return false;
  }
};

registerStats([
  defineStat({ id: 'inbox.unread', needs: ['inbox'], daily: false, fn: (s) => selectUnread(s.inbox) }),
  // How many rows of the Pings screen have a switch on.
  defineStat({ id: 'pings.onCount', needs: ['pings'], daily: false, fn: (s) => PING_ROWS.filter((r) => r.kinds.some((k) => s.pings.on[k])).length }),
  // Dots on the tab bar, built from the numbers each owner publishes.
  defineStat({
    id: 'shell.tabDots',
    needs: ['squad', 'medicine', 'cards', 'words', 'supplies', 'home', 'car'] as never,
    fn: () => ({
      squad: safe(() => stat('squad.tonightBirthdays')) || safe(() => stat('squad.overdueCalls')),
      glow: safe(() => stat('medicine.dueToday')),
      brain: safe(() => stat('cards.due')) || safe(() => stat('words.due')),
      stash: safe(() => stat('supplies.low')) || safe(() => stat('car.partsDue')),
    }),
  }),
]);
