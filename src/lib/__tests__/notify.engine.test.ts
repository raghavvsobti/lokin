import { renderHook } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { useInbox } from '../inbox';
import { cancelAll, planPreview, reconcile, registerPlanner, startNotify, usePings, useNotifyStatus, type PingRequest } from '../notify';
import { configureNotify } from '../notify/env';
import { resetPlanners } from '../notify/engine';
import { useLedger } from '../notify/ledger';
import { os } from './notify/helpers/fakeOs';
import { DAY, freshNotify, MIN, NOW } from './notify/helpers/setup';

jest.mock('expo-notifications', () => require('./notify/helpers/fakeOs').notificationsMock);

const req = (over: Partial<PingRequest> = {}): PingRequest => ({ key: 'water:w:1', kind: 'water', ownerId: 'w', when: { type: 'daily', min: 480 }, title: 'Water', body: 'Drink', to: 'Water', ...over });
const plan = (...r: PingRequest[]) => {
  resetPlanners();
  registerPlanner('test', [], () => r);
};

beforeEach(() => {
  freshNotify();
  resetPlanners();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('notify engine', () => {
  it('FOUND-Notify-02 reconcile twice schedules once under lokin:<key>', async () => {
    plan(req());
    await reconcile();
    const second = await reconcile();
    expect(os.scheduleCalls).toHaveLength(1);
    expect(os.scheduleCalls[0].identifier).toBe('lokin:water:w:1');
    expect(second.kept).toBe(1);
  });

  it('FOUND-Notify-03 a changed body cancels the old identifier and adds the new one', async () => {
    plan(req());
    await reconcile();
    plan(req({ body: 'Drink more' }));
    await reconcile();
    expect(os.cancelCalls).toContain('lokin:water:w:1');
    expect(os.scheduleCalls).toHaveLength(2);
    expect((os.scheduled.get('lokin:water:w:1')?.content as { body: string }).body).toBe('Drink more');
  });

  it('FOUND-Notify-04 a planner that stops returning a request cancels it and clears its ledger row', async () => {
    plan(req());
    await reconcile();
    plan();
    const res = await reconcile();
    expect(os.scheduled.size).toBe(0);
    expect(res.cancelled).toBe(1);
    expect(Object.keys(useLedger.getState().rows)).toEqual([]);
  });

  it('FOUND-Notify-05 a cleared OS is repaired from the ledger and counted', async () => {
    plan(req());
    await reconcile();
    os.scheduled.clear();
    const res = await reconcile();
    expect(os.scheduled.has('lokin:water:w:1')).toBe(true);
    expect(res.repairs).toBe(1);
  });

  it('FOUND-Notify-06 turning a kind off stops its pings and on restores them', async () => {
    plan(req());
    usePings.getState().setRow('water', false);
    await reconcile();
    expect(os.scheduled.size).toBe(0);
    usePings.getState().setRow('water', true);
    await reconcile();
    expect(os.scheduled.size).toBe(1);
  });

  it('FOUND-Notify-07 demo mode schedules nothing and reports demo', async () => {
    configureNotify({ demo: () => true });
    plan(req());
    const res = await reconcile();
    expect(os.scheduled.size).toBe(0);
    expect(res.problems).toContain('demo');
  });

  it('FOUND-Notify-17 with the daily brief on a digest kind is not sent alone but still previews', async () => {
    usePings.getState().set({ briefOn: true });
    plan(req({ key: 'refill:r:1', kind: 'refill', title: 'Refill', to: 'SupplyItem' }));
    await reconcile();
    expect(os.scheduled.size).toBe(0);
    expect(planPreview().map((p) => p.key)).toContain('refill:r:1');
  });

  it('FOUND-Notify-18 800 occurrences keep 450 and every medicine and wish', async () => {
    const os0 = Platform.OS; (Platform as { OS: string }).OS = 'android';
    try {
    const mk = (kind: PingRequest['kind'], n: number): PingRequest[] =>
      Array.from({ length: n }, (_, i) => req({ key: `${kind}:${i}`, kind, when: { type: 'once', at: NOW + (i + 1) * MIN * 10 }, title: `${kind}${i}`, publicTitle: 'Reminder' }));
    plan(...mk('medicine', 100), ...mk('wish', 100), ...mk('water', 600));
    const res = await reconcile();
    expect(os.scheduled.size).toBe(450);
    expect(res.dropped).toHaveLength(350);
    expect(res.problems).toContain('budget');
    const kept = [...os.scheduled.keys()];
    expect(kept.filter((k) => k.startsWith('lokin:medicine:'))).toHaveLength(100);
    expect(kept.filter((k) => k.startsWith('lokin:wish:'))).toHaveLength(100);
    } finally { (Platform as { OS: string }).OS = os0; }
  });

  it('FOUND-Notify-19 without permission nothing is scheduled and status reads denied', async () => {
    os.permission = { status: 'denied', granted: false, canAskAgain: true };
    plan(req());
    const res = await reconcile();
    expect(os.scheduled.size).toBe(0);
    expect(res.problems).toContain('permission');
    const hook = await renderHook(() => useNotifyStatus());
    expect(hook.result.current.permission).toBe('denied');
  });

  it('FOUND-Notify-20 exact denied schedules inexact triggers and reports exact-denied', async () => {
    os.exactGranted = false;
    plan(req({ key: 'task:t:1', kind: 'task', when: { type: 'once', at: NOW + DAY } }));
    const res = await reconcile();
    expect(res.problems).toContain('exact-denied');
    expect((os.scheduled.get('lokin:task:t:1')?.trigger as { delivery?: string }).delivery).toBeUndefined();
  });

  it('FOUND-Notify-22 ensureChannels twice creates each channel once', async () => {
    jest.resetModules();
    const fake = require('./notify/helpers/fakeOs') as typeof import('./notify/helpers/fakeOs');
    fake.resetOs();
    (Platform as { OS: string }).OS = 'android';
    const { ensureChannels } = require('../notify/channels') as typeof import('../notify/channels');
    await ensureChannels();
    await ensureChannels();
    expect(fake.os.channels.sort()).toEqual(['alarm_novib_v1', 'alarm_v1', 'digest_v1', 'medicine_v1', 'reminder_v1', 'silent_v1', 'water_v1']);
  });

  it('FOUND-Notify-23 two reconcile calls at once run one after the other with one follow-up', async () => {
    let calls = 0;
    resetPlanners();
    registerPlanner('count', [], () => {
      calls += 1;
      return [];
    });
    await Promise.all([reconcile(), reconcile(), reconcile()]);
    expect(calls).toBe(2);
  });

  it('FOUND-Notify-24 ten store changes in 300 ms cause one reconcile', async () => {
    jest.useFakeTimers();
    let calls = 0;
    let fire: () => void = () => undefined;
    resetPlanners();
    registerPlanner('burst', ['water'], () => {
      calls += 1;
      return [];
    });
    configureNotify({ subscribe: (_n, cb) => { fire = cb; return () => undefined; } });
    const stop = startNotify();
    await jest.advanceTimersByTimeAsync(0);
    const afterLaunch = calls;
    for (let i = 0; i < 10; i += 1) {
      fire();
      await jest.advanceTimersByTimeAsync(30);
    }
    await jest.advanceTimersByTimeAsync(600);
    expect(calls - afterLaunch).toBe(1);
    stop();
    jest.useRealTimers();
  });

  it('FOUND-Notify-24 a change in a needed store reconciles through the registry', async () => {
    jest.useFakeTimers();
    let calls = 0;
    resetPlanners();
    registerPlanner('inbox-reader', ['inbox'], () => {
      calls += 1;
      return [];
    });
    const stop = startNotify();
    await jest.advanceTimersByTimeAsync(0);
    const afterLaunch = calls;
    useInbox.setState({ items: [] });
    await jest.advanceTimersByTimeAsync(600);
    expect(calls - afterLaunch).toBe(1);
    stop();
    useInbox.setState({ items: [] });
    await jest.advanceTimersByTimeAsync(600);
    expect(calls - afterLaunch).toBe(1);
    jest.useRealTimers();
  });

  it('FOUND-Notify-18 orphans from older builds are cancelled, so the engine gets the whole budget', async () => {
    const os0 = Platform.OS; (Platform as { OS: string }).OS = 'android';
    try {
    for (let i = 0; i < 100; i += 1) os.scheduled.set(`legacy-${i}`, { identifier: `legacy-${i}`, content: {}, trigger: {} });
    plan(...Array.from({ length: 500 }, (_, i) => req({ key: `water:${i}`, when: { type: 'once', at: NOW + (i + 1) * MIN } })));
    const res = await reconcile();
    expect([...os.scheduled.keys()].filter((k) => k.startsWith('legacy-'))).toEqual([]);
    expect(os.scheduled.size).toBe(450);
    expect(res.dropped).toHaveLength(50);
    } finally { (Platform as { OS: string }).OS = os0; }
  });

  it('FOUND-Notify-18 an orphan the OS will not cancel still counts against the budget', async () => {
    for (let i = 0; i < 100; i += 1) os.scheduled.set(`legacy-${i}`, { identifier: `legacy-${i}`, content: {}, trigger: {} });
    os.failCancel = (id) => id.startsWith('legacy-');
    plan(...Array.from({ length: 500 }, (_, i) => req({ key: `water:${i}`, when: { type: 'once', at: NOW + (i + 1) * MIN } })));
    const res = await reconcile();
    expect([...os.scheduled.keys()].filter((k) => k.startsWith('lokin:'))).toHaveLength(350);
    expect(res.dropped).toHaveLength(150);
  });

  it('FOUND-Notify-18 on iPhone only 60 fit, because iOS keeps 64 pending, and medicine and wishes stay', async () => {
    const os0 = Platform.OS; (Platform as { OS: string }).OS = 'ios';
    try {
      const mk = (kind: PingRequest['kind'], n: number): PingRequest[] =>
        Array.from({ length: n }, (_, i) => req({ key: `${kind}:${i}`, kind, when: { type: 'once', at: NOW + (i + 1) * MIN * 10 }, title: `${kind}${i}`, publicTitle: 'Reminder' }));
      plan(...mk('medicine', 20), ...mk('wish', 10), ...mk('water', 100));
      const res = await reconcile();
      expect(os.scheduled.size).toBe(60);
      expect(res.problems).toContain('budget');
      const kept = [...os.scheduled.keys()];
      expect(kept.filter((k) => k.startsWith('lokin:medicine:'))).toHaveLength(20);
      expect(kept.filter((k) => k.startsWith('lokin:wish:'))).toHaveLength(10);
    } finally { (Platform as { OS: string }).OS = os0; }
  });

  it('FOUND-Notify-40 a request with an impossible time is dropped as invalid and never hangs', async () => {
    plan(
      req({ key: 'water:a', when: { type: 'daily', min: 1500 } }),
      req({ key: 'water:b', when: { type: 'interval', fromMin: 540, toMin: 1200, gapMin: 0 } }),
      req({ key: 'water:c', when: { type: 'weekly', days: [], min: 480 } }),
      req({ key: 'water:d', when: { type: 'monthly', day: 0, min: 480 } }),
      req({ key: 'water:e', when: { type: 'yearly', month: 13, day: 1, min: 480 } }),
      req({ key: 'water:ok' }),
    );
    const res = await reconcile();
    expect(res.problems).toContain('invalid-request');
    expect([...os.scheduled.keys()]).toEqual(['lokin:water:ok']);
  });

  it('FOUND-Notify-41 the deprecated scheduleDaily schedules nothing while demo is on', async () => {
    const { scheduleDaily } = require('../notify') as typeof import('../notify');
    const { setSettings } = require('../settings') as typeof import('../settings');
    setSettings({ demo: true });
    try {
      expect(await scheduleDaily('water', 'Water', 'Drink', '9:00 am', 'Water')).toBeNull();
      expect(os.scheduled.size).toBe(0);
    } finally {
      setSettings({ demo: false });
    }
  });

  it('FOUND-Notify-34 on web nothing is scheduled and problems is web', async () => {
    (Platform as { OS: string }).OS = 'web';
    plan(req());
    const res = await reconcile();
    expect(os.scheduled.size).toBe(0);
    expect(res.problems).toEqual(['web']);
  });

  it('FOUND-Notify-35 a failing OS call resolves with schedule-failed and logs only the kind', async () => {
    os.failSchedule = true;
    plan(req({ key: 'medicine:m:1', kind: 'medicine', title: 'Metformin', publicTitle: 'Reminder' }));
    const res = await reconcile();
    expect(res.problems).toContain('schedule-failed');
    const logged = JSON.stringify((console.warn as jest.Mock).mock.calls);
    expect(logged).toContain('NOTIFY_SCHEDULE_FAIL');
    expect(logged).toContain('medicine');
    expect(logged).not.toMatch(/Metformin|secret/);
  });

  it('invalid requests are dropped and reported', async () => {
    plan(req({ title: '' }), req({ key: 'x:1', when: { type: 'once', at: NOW - DAY } }));
    const res = await reconcile();
    expect(res.problems).toContain('invalid-request');
    expect(os.scheduled.size).toBe(0);
  });

  it('cancelAll removes every scheduled Betterish notification and the ledger', async () => {
    plan(req());
    await reconcile();
    expect(await cancelAll()).toBe(1);
    expect(os.scheduled.size).toBe(0);
    expect(useLedger.getState().rows).toEqual({});
  });

  it('FOUND-Inbox-05 a ledger row that fired while closed is backfilled on launch', async () => {
    plan(req());
    await reconcile();
    const id = 'lokin:water:w:1';
    useLedger.setState((s) => ({ rows: { ...s.rows, [id]: { ...s.rows[id], nextFireAt: NOW - 2 * 3_600_000 } } }));
    await reconcile('launch');
    const items = useInbox.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ source: 'backfill', fireAt: NOW - 2 * 3_600_000, kind: 'water' });
  });

  it('FOUND-Inbox-06 80 missed fires backfill the newest 50', async () => {
    plan();
    const rows = Object.fromEntries(
      Array.from({ length: 80 }, (_, i) => [`lokin:water:${i}`, { key: `water:${i}`, kind: 'water' as const, title: `W${i}`, body: 'b', to: 'Water', fingerprint: 'f', nextFireAt: NOW - (i + 1) * MIN, scheduledAt: NOW - DAY }]),
    );
    useLedger.setState({ rows });
    await reconcile('launch');
    const items = useInbox.getState().items;
    expect(items).toHaveLength(50);
    expect(Math.min(...items.map((i) => i.fireAt))).toBe(NOW - 50 * MIN);
  });

  it('status exposes the next fire after a reconcile', async () => {
    plan(req());
    const res = await reconcile();
    expect(res.nextFire).toEqual({ key: 'water:w:1', at: NOW + DAY });
  });
});
