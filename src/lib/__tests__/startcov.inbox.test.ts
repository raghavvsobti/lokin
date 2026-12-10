import { inboxAdd, markAllRead, useInbox } from '../inbox';
import { reconcile, startNotify } from '../notify';
import { resetPlanners } from '../notify/engine';
import { notificationsMock, os } from './notify/helpers/fakeOs';
import { freshNotify, NOW } from './notify/helpers/setup';

jest.mock('expo-notifications', () => require('./notify/helpers/fakeOs').notificationsMock);

const note = (data: Record<string, unknown> = {}) => ({
  date: NOW,
  request: { identifier: 'lokin:water:1', content: { title: 'Drink water', body: 'Glass time', data: { key: 'water:1', kind: 'water', to: 'Water', fireAt: NOW, ...data } }, trigger: null },
});

beforeEach(() => {
  freshNotify();
  resetPlanners();
});

describe('Delivered pings reach the Inbox', () => {
  it('START-Inbox-03 the delivery listener adds one unread item with receivedAt set', async () => {
    const stop = startNotify();
    await reconcile();
    expect(useInbox.getState().items).toEqual([]);
    os.received[0](note());
    const items = useInbox.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ key: 'water:1', kind: 'water', title: 'Drink water', body: 'Glass time', to: 'Water', source: 'delivered', receivedAt: NOW, readAt: null });
    stop();
  });

  it('START-Inbox-04 the same key and fireAt from the listener and the tray make one item', async () => {
    os.presented = [note()];
    const stop = startNotify();
    await reconcile();
    expect(useInbox.getState().items.filter((i) => i.key === 'water:1')).toHaveLength(1);
    os.received[0](note());
    os.received[0](note());
    const items = useInbox.getState().items.filter((i) => i.key === 'water:1');
    expect(items).toHaveLength(1);
    expect(items.map((i) => i.source)).toEqual(['tray']);
    stop();
  });
});

describe('App icon badge', () => {
  it('START-Gate-20 the badge follows the unread count and clears when everything is read', async () => {
    const badge = notificationsMock.setBadgeCountAsync as jest.Mock;
    badge.mockClear();
    const stop = startNotify();
    await reconcile();
    for (let i = 1; i <= 3; i += 1) inboxAdd({ key: `water:${i}`, fireAt: NOW + i * 60_000, kind: 'water', title: 'Water', body: '', to: 'Water', source: 'delivered', receivedAt: NOW });
    expect(badge).toHaveBeenLastCalledWith(3);
    markAllRead();
    expect(badge).toHaveBeenLastCalledWith(0);
    stop();
  });
});
