import { Linking, Platform } from 'react-native';

import { useInbox } from '@/lib/inbox';
import { handleNotification, openFromNotification, reconcile, startNotify, usePings } from '@/lib/notify';
import { go } from '@/lib/routes';
import { os } from '@/lib/__tests__/notify/helpers/fakeOs';
import { freshNotify, NOW } from '@/lib/__tests__/notify/helpers/setup';
import { openWhatsApp } from '../logic';
import '../planners';
import { empty, useSquad } from '../store';

jest.mock('expo-notifications', () => require('@/lib/__tests__/notify/helpers/fakeOs').notificationsMock);
jest.mock('@/lib/routes', () => ({ go: jest.fn() }));

const birthdayPerson = () => useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend', birthday: { d: 3, m: 2 } } as never);
const wishIds = () => [...os.scheduled.keys()].filter((k) => k.startsWith('lokin:wish:'));

beforeEach(() => {
  freshNotify();
  useSquad.setState(empty());
  (go as jest.Mock).mockClear();
});
afterEach(() => jest.restoreAllMocks());

/** What the OS hands the app when a scheduled ping fires. */
const delivered = (id: string) => {
  const r = os.scheduled.get(id)!;
  return { date: NOW, request: { identifier: id, content: r.content, trigger: null } };
};

describe('squad notification routing', () => {
  it('SQUAD-People-14 with the wish kind off, no wish key reaches the OS', async () => {
    usePings.getState().setRow('wish', false);
    birthdayPerson();
    await reconcile();
    expect(wishIds()).toEqual([]);
    // Control: the same person with the kind on does schedule wishes, so the empty list above means something.
    usePings.getState().setRow('wish', true);
    await reconcile();
    expect(wishIds().length).toBe(3);
  });

  it('SQUAD-People-19 a delivered wish ping puts one wish item in the inbox that opens Midnight with the person id', async () => {
    const id = birthdayPerson();
    await reconcile();
    const mid = `lokin:wish:${id}:mid`;
    await handleNotification(delivered(mid) as never);
    await handleNotification(delivered(mid) as never);
    const items = useInbox.getState().items.filter((i) => i.kind === 'wish');
    expect(items).toHaveLength(1);
    expect(items[0]).toEqual(expect.objectContaining({ to: 'Midnight', params: { id } }));
  });

  it('SQUAD-Midnight-03 a response whose data carries the person id opens Midnight with that id', async () => {
    const id = birthdayPerson();
    await reconcile();
    const data = os.scheduled.get(`lokin:wish:${id}:mid`)!.content.data;
    openFromNotification(data);
    expect(go).toHaveBeenCalledWith('Midnight', { id });
  });

  it('SQUAD-Midnight-04 a cold start tap reads the last response once and routes it', async () => {
    const id = birthdayPerson();
    await reconcile();
    os.lastResponse = { notification: delivered(`lokin:wish:${id}:mid`), actionIdentifier: 'default' };
    const { getLastNotificationResponseAsync } = jest.requireMock('expo-notifications') as { getLastNotificationResponseAsync: jest.Mock };
    getLastNotificationResponseAsync.mockClear();
    const stop = startNotify();
    await new Promise((r) => setTimeout(r, 0));
    expect(getLastNotificationResponseAsync).toHaveBeenCalledTimes(1);
    expect(go).toHaveBeenCalledTimes(1);
    expect(go).toHaveBeenCalledWith('Midnight', { id });
    stop();
  });
});

describe('openWhatsApp', () => {
  it('SQUAD-Midnight-06 without WhatsApp installed it opens wa.me with the text', async () => {
    (Platform as { OS: string }).OS = 'android';
    const can = jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(false);
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
    const how = await openWhatsApp('Happy birthday', '+91 98765 43210');
    expect(can).toHaveBeenCalledWith(expect.stringMatching(/^whatsapp:\/\/send/));
    expect(how).toBe('web');
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('https://wa.me/919876543210?text=Happy%20birthday');
  });
});
