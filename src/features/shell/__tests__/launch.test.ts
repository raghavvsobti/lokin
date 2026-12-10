import { router } from 'expo-router';

import '@/features/recap/store';
import { useRecap, type RecapSnapshot } from '@/features/recap/store';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { onLaunch } from '../launch';

const DAY = 864e5;
const T0 = Date.UTC(2026, 11, 10, 12);

const snap = (p: Partial<RecapSnapshot> = {}): RecapSnapshot => ({
  ...(useRecap.getState().snapshots[0] ?? {}),
  id: 's1', createdAt: T0, updatedAt: T0, deletedAt: null, period: 'Week', startDay: '2026-11-30', endDay: '2026-12-06',
  scheduledFor: T0 - DAY, deliveredAt: T0 - DAY, seenAt: null, interstitialShownAt: null, plans: {}, ...p,
} as RecapSnapshot);

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true });
  jest.clearAllMocks();
});

describe('onLaunch', () => {
  it('START-Inbox-17 opens the missed recap once for a signed in user', async () => {
    useRecap.setState({ snapshots: [snap()] });
    expect((await onLaunch(T0)).recap).toBe(true);
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/RecapPing' }));
  });

  it('does not open a recap that was seen or already shown', async () => {
    useRecap.setState({ snapshots: [snap({ interstitialShownAt: T0 - 1000 })] });
    expect((await onLaunch(T0)).recap).toBe(false);
    useRecap.setState({ snapshots: [snap({ seenAt: T0 - 1000 })] });
    expect((await onLaunch(T0)).recap).toBe(false);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('does not open a recap before sign in or onboarding', async () => {
    useRecap.setState({ snapshots: [snap()] });
    useSettings.setState({ ...empty() });
    expect((await onLaunch(T0)).recap).toBe(false);
    useSettings.setState({ ...empty(), mode: 'local', onboarded: false });
    expect((await onLaunch(T0)).recap).toBe(false);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('START-Inbox-17 closes ended periods itself before looking for a missed recap', async () => {
    const snapshot = require('@/features/recap/snapshot') as typeof import('@/features/recap/snapshot');
    const spy = jest.spyOn(snapshot, 'closePeriods').mockImplementation(() => {
      useRecap.setState({ snapshots: [snap()] });
      return 1;
    });
    useRecap.setState({ snapshots: [] });
    expect((await onLaunch(T0)).recap).toBe(true);
    expect(spy).toHaveBeenCalledWith(T0);
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/RecapPing' }));
    spy.mockRestore();
  });

  it('opens the app even when closing periods throws', async () => {
    const snapshot = require('@/features/recap/snapshot') as typeof import('@/features/recap/snapshot');
    const spy = jest.spyOn(snapshot, 'closePeriods').mockImplementation(() => { throw new Error('bad'); });
    await expect(onLaunch(T0)).resolves.toEqual(expect.objectContaining({ recap: false }));
    spy.mockRestore();
  });

  it('runs the media sweep and survives it failing', async () => {
    const media = require('@/lib/media') as typeof import('@/lib/media');
    const spy = jest.spyOn(media, 'sweepMedia').mockRejectedValueOnce(new Error('disk'));
    await expect(onLaunch(T0)).resolves.toEqual(expect.objectContaining({ recap: false }));
    expect(spy).toHaveBeenCalledWith(T0);
  });
});

describe('launchOnce', () => {
  it('START-Inbox-17b a double mount still opens the missed recap only once', async () => {
    const { launchOnce } = require('../launch') as typeof import('../launch');
    useRecap.setState({ snapshots: [snap()] });
    const [a, b] = await Promise.all([launchOnce(T0), launchOnce(T0)]);
    expect(a).toBe(b);
    expect(router.push).toHaveBeenCalledTimes(1);
  });
});
