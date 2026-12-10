import { clearAll, dayBucket, inboxAdd, markAllRead, markRead, migrateInbox, removeItem, selectUnread, unremoveItem, useInbox, type InboxItem } from '../inbox';
import { usePings } from '../notify';
import { freshNotify, DAY, MIN, NOW } from './notify/helpers/setup';

jest.mock('expo-notifications', () => require('./notify/helpers/fakeOs').notificationsMock);

const add = (over: Partial<Parameters<typeof inboxAdd>[0]> = {}) =>
  inboxAdd({ key: 'water:1', fireAt: NOW, kind: 'water', title: 'Water', body: 'Drink', to: 'Water', source: 'delivered', ...over });

beforeEach(() => freshNotify());

describe('inbox', () => {
  it('FOUND-Inbox-01 a fresh install has no items and no unread', () => {
    expect(useInbox.getState().items).toEqual([]);
    expect(selectUnread(useInbox.getState())).toBe(0);
  });

  it('FOUND-Inbox-03 adding past 200 live items drops the oldest', () => {
    const items = Array.from({ length: 205 }, (_, i) => ({ ...(add({ key: `k${i}`, fireAt: NOW + i }) as InboxItem), receivedAt: NOW - 500 + i }));
    useInbox.setState({ items: items.reverse() });
    add({ key: 'new', fireAt: NOW + 999 });
    const live = useInbox.getState().items.filter((i) => i.deletedAt === null);
    expect(live).toHaveLength(200);
    expect(live.some((i) => i.key === 'k0')).toBe(false);
    expect(live.some((i) => i.key === 'new')).toBe(true);
  });

  it('FOUND-Inbox-04 an item of a kind that is off is not added', () => {
    usePings.getState().setRow('water', false);
    expect(add()).toBeNull();
    expect(useInbox.getState().items).toHaveLength(0);
  });

  it('FOUND-Inbox-07 an item received at 23:50 yesterday is yesterday at 00:10', () => {
    const received = Date.UTC(2027, 0, 14, 23, 50);
    const item = { ...(add({ fireAt: received }) as InboxItem), receivedAt: received };
    expect(dayBucket(item, '2027-01-15')).toBe('yesterday');
    expect(dayBucket({ ...item, receivedAt: Date.UTC(2027, 0, 15, 0, 1) }, '2027-01-15')).toBe('today');
    expect(dayBucket({ ...item, receivedAt: received - 3 * DAY }, '2027-01-15')).toBe('week');
    expect(dayBucket({ ...item, receivedAt: received - 20 * DAY }, '2027-01-15')).toBe('earlier');
  });

  it('FOUND-Inbox-08 mark all read brings unread to 0', () => {
    add({ key: 'a', fireAt: NOW }); add({ key: 'b', fireAt: NOW + 5 * MIN }); add({ key: 'c', fireAt: NOW + 10 * MIN });
    expect(selectUnread(useInbox.getState())).toBe(3);
    markAllRead();
    expect(selectUnread(useInbox.getState())).toBe(0);
  });

  it('FOUND-Inbox-09 a removed item comes back with unremove', () => {
    const it = add() as InboxItem;
    removeItem(it.id);
    expect(useInbox.getState().items[0].deletedAt).not.toBeNull();
    unremoveItem(it.id);
    expect(useInbox.getState().items[0].deletedAt).toBeNull();
  });

  it('FOUND-Inbox-10 the v1 store drops its six seed items and keeps a pushed Supplies item', () => {
    const v1 = {
      items: [
        ...['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, kind: 'manifest', title: 'seed', body: 'b', when: 'now', to: 'Main', read: false })),
        { id: 'k3x9abc', kind: 'refill', title: 'Running low', body: 'Soap', when: 'now', to: 'SupplyItem', read: false },
      ],
    };
    const v2 = migrateInbox(v1, NOW);
    expect(v2.items).toHaveLength(1);
    expect(v2.items[0]).toMatchObject({ id: 'k3x9abc', kind: 'refill', fireAt: NOW, receivedAt: NOW, deletedAt: null, readAt: null });
  });

  it('removed items older than 30 days are purged on the next add', () => {
    const old = { ...(add({ key: 'old' }) as InboxItem), deletedAt: NOW - 31 * DAY };
    useInbox.setState({ items: [old] });
    add({ key: 'fresh', fireAt: NOW + 1 });
    expect(useInbox.getState().items.map((i) => i.key)).toEqual(['fresh']);
  });

  it('clearAll removes every live item and markRead sets readAt', () => {
    const it = add() as InboxItem;
    markRead(it.id);
    expect(useInbox.getState().items[0].readAt).toBe(NOW);
    clearAll();
    expect(useInbox.getState().items.every((i) => i.deletedAt !== null)).toBe(true);
  });

  it('the deprecated push still adds a Supplies item for old screens', () => {
    useInbox.getState().push({ kind: 'refill', title: 'Low', body: 'Soap', when: 'now', to: 'SupplyItem' });
    expect(useInbox.getState().items[0]).toMatchObject({ kind: 'refill', source: 'app', to: 'SupplyItem' });
  });
});
