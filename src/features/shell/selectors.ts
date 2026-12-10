import { selectUnread } from '@/lib/inbox';
import { defineStat, registerStats } from '@/lib/stats';

declare module '@/lib/stats' {
  interface StatMap {
    'inbox.unread': { arg: void; value: number };
  }
}

registerStats([
  defineStat({
    id: 'inbox.unread',
    needs: ['inbox'],
    daily: false,
    fn: (s) => selectUnread(s.inbox),
  }),
]);
