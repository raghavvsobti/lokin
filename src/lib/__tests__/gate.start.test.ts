import { router } from 'expo-router';

import { inboxAdd, useInbox } from '../inbox';
import { openFromNotification, resetOpenState } from '../notify/open';
import { decideRoute, isRoute, ROUTES } from '../routes';
import { setSettings, useSettings, empty } from '../settings';

const s = (p: Partial<{ mode: 'none' | 'local'; onboarded: boolean; step: string | null }>) => ({
  mode: p.mode ?? 'local',
  onboarded: p.onboarded ?? true,
  onboarding: p.step === undefined ? null : { step: p.step },
});

describe('decideRoute', () => {
  it('START-Gate-01 sends a signed out user at Today to Login', () => {
    expect(decideRoute(s({ mode: 'none', onboarded: false }), 'index')).toBe('/Login');
  });

  it('START-Gate-02 sends a signed in, unfinished user to onboarding', () => {
    expect(decideRoute(s({ onboarded: false, step: 'habits' }), 'index')).toBe('/Onboard');
    expect(decideRoute(s({ onboarded: false, step: 'perms' }), 'index')).toBe('/Setup');
    expect(decideRoute(s({ onboarded: false, step: 'habits' }), 'Onboard')).toBeNull();
  });

  it('START-Gate-02 lets an onboarding user open PersonAdd from the birthdays step', () => {
    expect(decideRoute(s({ onboarded: false, step: 'birthdays' }), 'PersonAdd')).toBeNull();
    expect(decideRoute(s({ onboarded: false, step: 'birthdays' }), 'Water')).toBe('/Onboard');
  });

  it('START-Gate-03 sends an onboarded user off Login to Today', () => {
    expect(decideRoute(s({}), 'Login')).toBe('/');
    expect(decideRoute(s({}), 'Water')).toBeNull();
  });

  it('START-Gate-04 lets a signed out user open Setup', () => {
    expect(decideRoute(s({ mode: 'none', onboarded: false }), 'Setup')).toBeNull();
  });

  it('every ROUTES name is a route and an unknown one is not', () => {
    expect(ROUTES.every(isRoute)).toBe(true);
    expect(isRoute('Nope')).toBe(false);
  });
});

describe('openFromNotification', () => {
  beforeEach(() => {
    resetOpenState();
    useSettings.setState({ ...empty(), mode: 'local', onboarded: true });
    useInbox.setState({ items: [] });
    jest.clearAllMocks();
  });

  it('START-Gate-13 opens Inbox for an unknown route', () => {
    openFromNotification({ to: 'Nope' });
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Inbox' }));
  });

  it('START-Gate-14 opens the list when a record screen has no id', () => {
    openFromNotification({ to: 'SupplyItem' });
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Supplies' }));
    openFromNotification({ to: 'SupplyItem', params: { id: 'x' } });
    expect(router.push).toHaveBeenLastCalledWith(expect.objectContaining({ pathname: '/SupplyItem', params: { id: 'x' } }));
  });

  it('START-Gate-18 marks the inbox item read when its notification is tapped', () => {
    setSettings({ mode: 'local' });
    const item = inboxAdd({ key: 'water:1', fireAt: 1000, kind: 'water', title: 'Water', body: 'Drink', to: 'Water', source: 'delivered' });
    expect(item).not.toBeNull();
    openFromNotification({ to: 'Water', key: 'water:1', fireAt: 1000 });
    expect(useInbox.getState().items[0].readAt).not.toBeNull();
  });

  it('START-Gate-17 drops a tap while signed out', () => {
    setSettings({ mode: 'none' });
    openFromNotification({ to: 'Water' });
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('cold start tap', () => {
  const notif = jest.requireMock('expo-notifications') as { __setLastResponse(r: unknown): void; getLastNotificationResponseAsync: jest.Mock };
  const response = (id: string) => ({
    actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
    notification: { date: 1000, request: { identifier: id, content: { title: 'Water', body: 'Drink', data: { key: `water:${id}`, kind: 'water', to: 'Water', fireAt: 1000 } } } },
  });

  beforeEach(() => {
    resetOpenState();
    jest.clearAllMocks();
  });

  it('START-Gate-15 a tap that launched the app opens its screen once settings have loaded', async () => {
    const { registry } = require('../registry') as typeof import('../registry');
    const { startNotify } = require('../notify/engine') as typeof import('../notify/engine');
    // Settings still loading: the store reads as signed out until hydration ends.
    useSettings.setState({ ...empty(), mode: 'none' });
    let release: () => void = () => undefined;
    const gate = new Promise<'ok'>((r) => { release = () => r('ok'); });
    const spy = jest.spyOn(registry, 'whenHydrated').mockImplementation(() => gate);
    notif.__setLastResponse(response('cold1'));
    const stop = startNotify();
    await new Promise((r) => setTimeout(r, 0));
    expect(router.push).not.toHaveBeenCalled();
    useSettings.setState({ mode: 'local', onboarded: true });
    release();
    await new Promise((r) => setTimeout(r, 0));
    await new Promise((r) => setTimeout(r, 0));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Water' }));
    stop();
    spy.mockRestore();
  });
});

describe('launched from a notification', () => {
  const notif = jest.requireMock('expo-notifications') as { __setLastResponse(r: unknown): void; getLastNotificationResponseAsync: jest.Mock };

  it('START-Gate-40 the notify module says whether a tap started the app, and a failure reads as no', async () => {
    const { launchedFromNotification } = require('../notify') as typeof import('../notify');
    notif.__setLastResponse(null);
    await expect(launchedFromNotification()).resolves.toBe(false);
    notif.__setLastResponse({ actionIdentifier: 'default', notification: { date: 1, request: { identifier: 'x', content: { data: {} } } } });
    await expect(launchedFromNotification()).resolves.toBe(true);
    notif.getLastNotificationResponseAsync.mockRejectedValueOnce(new Error('no'));
    await expect(launchedFromNotification()).resolves.toBe(false);
    notif.__setLastResponse(null);
  });
});
