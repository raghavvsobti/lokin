import { Platform } from 'react-native';

import { useInbox } from '../inbox';
import { handleNotification, muteForeground, openFromNotification, reconcile, resetOpenState, runPendingOpen, startNotify, usePings } from '../notify';
import { configureNotify } from '../notify/env';
import { resetPlanners } from '../notify/engine';
import { migratePings } from '../notify/pings';
import { go } from '../routes';
import { os } from './notify/helpers/fakeOs';
import { freshNotify, NOW } from './notify/helpers/setup';

jest.mock('expo-notifications', () => require('./notify/helpers/fakeOs').notificationsMock);
jest.mock('../routes', () => ({ go: jest.fn() }));

const note = (kind: string, over: Record<string, unknown> = {}, identifier = `lokin:${kind}:1`) => ({
  date: NOW,
  request: { identifier, content: { title: `T ${kind}`, body: 'B', data: { key: `${kind}:1`, kind, to: 'Main', fireAt: NOW, ...over } }, trigger: null },
});

beforeEach(() => {
  freshNotify();
  resetPlanners();
  resetOpenState();
  (go as jest.Mock).mockClear();
});

describe('notify foreground handler', () => {
  it('FOUND-Notify-28 a cards notification in the foreground is silent, hidden and still in the Inbox', async () => {
    usePings.getState().setRow('cards', true);
    const b = await handleNotification(note('cards') as never);
    expect(b).toMatchObject({ shouldPlaySound: false, shouldShowBanner: false });
    expect(useInbox.getState().items).toHaveLength(1);
    expect(useInbox.getState().items[0]).toMatchObject({ kind: 'cards', source: 'delivered' });
  });

  it('FOUND-Notify-29 muting keeps medicine loud and silences manifest', async () => {
    muteForeground('zen', true);
    const m = await handleNotification(note('manifest') as never);
    const d = await handleNotification(note('medicine') as never);
    expect(m.shouldPlaySound).toBe(false);
    expect(d.shouldPlaySound).toBe(true);
    muteForeground('zen', false);
    expect((await handleNotification(note('manifest', {}, 'lokin:manifest:2') as never)).shouldPlaySound).toBe(true);
  });

  it('FOUND-Inbox-02 the same key and fireAt from listener and tray is one item', async () => {
    os.presented = [note('water')];
    const stop = startNotify();
    await reconcile();
    os.received[0](note('water'));
    await handleNotification(note('water') as never);
    expect(useInbox.getState().items.filter((i) => i.kind === 'water')).toHaveLength(1);
    stop();
  });

  it('FOUND-Inbox-05 a ping the OS delivered late is in the tray and the ledger once, not twice', async () => {
    jest.useFakeTimers();
    const due = NOW - 2 * 3_600_000;
    // Inexact delivery: the OS showed it 20 minutes after its planned time.
    os.presented = [{ ...note('water', { fireAt: due }), date: due + 20 * 60_000 }];
    const { useLedger } = require('../notify/ledger') as typeof import('../notify/ledger');
    useLedger.setState({ rows: { 'lokin:water:1': { key: 'water:1', kind: 'water', title: 'T water', body: 'B', to: 'Main', fingerprint: 'f', nextFireAt: due, scheduledAt: NOW - 86_400_000 } }, lastRunAt: NOW - 86_400_000 });
    const stop = startNotify();
    try {
      await jest.advanceTimersByTimeAsync(0);
      await reconcile();
      expect(useInbox.getState().items.filter((i) => i.kind === 'water')).toHaveLength(1);
    } finally {
      stop();
      jest.useRealTimers();
    }
  });
});

describe('notify taps', () => {
  it('FOUND-Notify-30 a tap opens the screen with string params and marks the item read', async () => {
    await handleNotification(note('squad', { to: 'Person', params: { id: 'p1', n: 3 } }) as never);
    const item = useInbox.getState().items[0];
    openFromNotification({ key: 'squad:1', kind: 'squad', to: 'Person', params: { id: 'p1', n: 3 }, fireAt: NOW });
    expect(go).toHaveBeenCalledWith('Person', { id: 'p1' });
    expect(useInbox.getState().items.find((i) => i.id === item.id)?.readAt).not.toBeNull();
  });

  it('FOUND-Notify-31 an unknown route opens the Inbox', () => {
    configureNotify({ isRoute: (n) => n !== 'Nope' });
    openFromNotification({ to: 'Nope' });
    expect(go).toHaveBeenCalledWith('Inbox', undefined);
  });

  it('FOUND-Notify-32 a cold start response is handled once across two starts', async () => {
    os.lastResponse = { notification: note('squad', { to: 'Person' }), actionIdentifier: 'default' };
    const a = startNotify();
    await new Promise((r) => setTimeout(r, 0));
    const b = startNotify();
    await new Promise((r) => setTimeout(r, 0));
    expect((go as jest.Mock).mock.calls.filter((c) => c[0] === 'Person')).toHaveLength(1);
    a();
    b();
    await reconcile();
  });

  it('FOUND-Notify-33 a tap while locked opens once after unlock', () => {
    let locked = true;
    configureNotify({ isLocked: () => locked });
    openFromNotification({ to: 'Person', params: { id: 'p1' } });
    expect(go).not.toHaveBeenCalled();
    locked = false;
    runPendingOpen();
    runPendingOpen();
    expect(go).toHaveBeenCalledTimes(1);
    expect(go).toHaveBeenCalledWith('Person', { id: 'p1' });
  });

  it('a tap while signed out is dropped', () => {
    configureNotify({ isSignedIn: () => false });
    openFromNotification({ to: 'Person' });
    runPendingOpen();
    expect(go).not.toHaveBeenCalled();
  });
});

describe('pings store', () => {
  it('FOUND-Notify-36 v1 pings migrate to the v2 kinds', () => {
    const v2 = migratePings({ on: { streak: false, refill: false, squad: true, cards: false } });
    expect(v2.on).toMatchObject({ habit: false, refill: false, gadget: false, car: false, home: false, vault: false, squad: true, calendar: true, cards: false, words: false, learn: false, water: true, salon: true });
    expect(v2).toMatchObject({ briefOn: expect.any(Boolean), briefMin: 420, nightMin: 1290 });
  });

  it('FOUND-Notify-37 turning the Heads-ups row off switches its seven kinds', () => {
    usePings.getState().setRow('headsUp', false);
    const on = usePings.getState().on;
    expect([on.gadget, on.car, on.home, on.vault, on.wardrobe, on.packing, on.salon]).toEqual(Array(7).fill(false));
    expect(on.water).toBe(true);
  });

  it('the deprecated toggle and streak key still work for old screens', () => {
    usePings.getState().toggle('streak');
    expect(usePings.getState().on.habit).toBe(false);
    expect(usePings.getState().on.streak).toBe(false);
  });
});
