/* PLATFORM-Notify-* rows (docs/specs/PLATFORM.md S7). Each test runs the real notify engine over a fake OS. */
import { renderHook } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { useInbox } from '../inbox';
import {
  applyQuiet, expand, handleNotification, openFromNotification, planPreview, reconcile, registerPlanner, startNotify, toTriggers, useNotifyStatus, usePings,
  type Occurrence, type PingRequest,
} from '../notify';
import { configureNotify } from '../notify/env';
import { resetPlanners } from '../notify/engine';
import { useLedger } from '../notify/ledger';
import { go } from '../routes';
import { inWindow } from '../time';
import { os } from './notify/helpers/fakeOs';
import { DAY, freshNotify, HOUR, MIN, NOW } from './notify/helpers/setup';

jest.mock('expo-notifications', () => require('./notify/helpers/fakeOs').notificationsMock);
jest.mock('../routes', () => ({ go: jest.fn() }));

const UTC = 'UTC';
const LA = 'America/Los_Angeles';
const at = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi);
const req = (over: Partial<PingRequest> = {}): PingRequest => ({ key: 'water:w:1', kind: 'water', ownerId: 'w', when: { type: 'daily', min: 480 }, title: 'Water', body: 'Drink', to: 'Water', ...over });
const plan = (...r: PingRequest[]) => {
  resetPlanners();
  registerPlanner('test', [], () => r);
};
const quiet = { on: true, from: 1320, to: 360 };
const ctx = (over: Partial<Parameters<typeof toTriggers>[1]> = {}) => ({ at: at(2027, 1, 15, 7), tz: UTC, deviceTz: UTC, quiet, briefOn: false, exact: true, ...over });
const trig = (id: string) => os.scheduled.get(id)?.trigger as Record<string, unknown> | undefined;

beforeEach(() => {
  freshNotify();
  resetPlanners();
  (go as jest.Mock).mockClear();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('PLATFORM notify reconcile', () => {
  it('PLATFORM-Notify-02 reconcile twice gives the OS one schedule call for the request', async () => {
    plan(req());
    await reconcile();
    await reconcile();
    expect(os.scheduleCalls.filter((c) => c.identifier === 'lokin:water:w:1')).toHaveLength(1);
  });

  it('PLATFORM-Notify-03 a request whose title changes cancels the old id and adds the new content', async () => {
    plan(req());
    await reconcile();
    plan(req({ title: 'Water now' }));
    await reconcile();
    expect(os.cancelCalls).toContain('lokin:water:w:1');
    expect(os.scheduleCalls).toHaveLength(2);
    expect((os.scheduled.get('lokin:water:w:1')?.content as { title: string }).title).toBe('Water now');
  });

  it('PLATFORM-Notify-04 a request the planner stops returning is cancelled and its ledger row removed', async () => {
    plan(req());
    await reconcile();
    expect(Object.keys(useLedger.getState().rows)).toEqual(['lokin:water:w:1']);
    plan();
    await reconcile();
    expect(os.scheduled.size).toBe(0);
    expect(useLedger.getState().rows).toEqual({});
  });

  it('PLATFORM-Notify-05 after the OS loses every notification the next reconcile re-adds every ledger entry', async () => {
    plan(req({ key: 'water:a' }), req({ key: 'water:b' }), req({ key: 'water:c' }));
    await reconcile();
    os.scheduled.clear();
    const res = await reconcile();
    expect([...os.scheduled.keys()].sort()).toEqual(['lokin:water:a', 'lokin:water:b', 'lokin:water:c']);
    expect(res.repairs).toBe(3);
  });

  it('PLATFORM-Notify-06 a kind switched off is cancelled and comes back when switched on', async () => {
    plan(req());
    await reconcile();
    usePings.getState().setRow('water', false);
    await reconcile();
    expect(os.scheduled.size).toBe(0);
    usePings.getState().setRow('water', true);
    await reconcile();
    expect(os.scheduled.size).toBe(1);
  });

  it('PLATFORM-Notify-07 a respect request at 23:00 in quiet hours has no 23:00 trigger and the 06:00 summary counts it', async () => {
    configureNotify({ quiet: () => quiet });
    plan(req({ key: 'water:late', when: { type: 'once', at: NOW + 15 * HOUR } }));
    await reconcile();
    const dates = [...os.scheduled.values()].map((r) => (r.trigger as { date?: number }).date);
    expect(dates).not.toContain(at(2027, 1, 15, 23));
    expect(dates).toEqual([at(2027, 1, 16, 6)]);
    const summary = [...os.scheduled.values()][0].content as { title: string };
    expect(summary.title).toBe('1 thing while you were away.');
  });

  it('PLATFORM-Notify-08 a medicine dose at 23:00 and a wish at 00:00 stay on time in quiet hours', async () => {
    configureNotify({ quiet: () => quiet });
    plan(
      req({ key: 'medicine:m:1', kind: 'medicine', title: 'Pill', publicTitle: 'Reminder', when: { type: 'once', at: NOW + 15 * HOUR } }),
      req({ key: 'wish:p:1', kind: 'wish', title: 'Wish', publicTitle: 'Reminder', when: { type: 'once', at: NOW + 16 * HOUR } }),
    );
    await reconcile();
    expect((trig('lokin:medicine:m:1') as { date: number }).date).toBe(at(2027, 1, 15, 23));
    expect((trig('lokin:wish:p:1') as { date: number }).date).toBe(at(2027, 1, 16, 0));
    expect(os.scheduled.size).toBe(2);
  });

  it('PLATFORM-Notify-09 a weekday request with a skip day gets dated triggers and none on the skip day', () => {
    const r = req({ key: 'habit:h:1', kind: 'habit', when: { type: 'weekly', days: [0, 1, 2, 3, 4], min: 420 }, skip: ['2027-01-18'] });
    const out = toTriggers([r], ctx());
    expect(out.length).toBeGreaterThanOrEqual(4);
    expect(out.every((o) => (o.trigger as { type: string }).type === 'date')).toBe(true);
    const days = out.map((o) => new Date((o.trigger as { date: number }).date).toISOString().slice(0, 10));
    expect(days).not.toContain('2027-01-18');
    expect(days).toEqual(expect.arrayContaining(['2027-01-19', '2027-01-20', '2027-01-21']));
    expect(days.every((d) => new Date(d).getUTCDay() !== 0 && new Date(d).getUTCDay() !== 6)).toBe(true);
  });

  it('PLATFORM-Notify-10 with a window that crosses midnight 01:00 counts as inside it', () => {
    expect(inWindow(60, 1320, 360)).toBe(true);
    expect(inWindow(23 * 60, 1320, 360)).toBe(true);
    expect(inWindow(12 * 60, 1320, 360)).toBe(false);
    const occ: Occurrence = { key: 'k', at: at(2027, 1, 16, 1), req: req() };
    const { ring, summaries } = applyQuiet([occ], quiet, UTC);
    expect(ring).toHaveLength(0);
    expect(summaries[0].at).toBe(at(2027, 1, 16, 6));
  });

  it('PLATFORM-Notify-11 with the daily brief on a refill request is not scheduled alone but is still planned', async () => {
    usePings.getState().set({ briefOn: true });
    plan(req({ key: 'refill:r:1', kind: 'refill', title: 'Refill', to: 'SupplyItem' }));
    await reconcile();
    expect(os.scheduled.size).toBe(0);
    expect(planPreview().map((p) => p.key)).toContain('refill:r:1');
  });

  it('PLATFORM-Notify-12 with exact alarms denied a wish uses an inexact trigger and the banner flag is set', async () => {
    os.exactGranted = false;
    plan(req({ key: 'wish:p:1', kind: 'wish', publicTitle: 'Reminder', when: { type: 'once', at: NOW + DAY } }));
    const res = await reconcile();
    expect(trig('lokin:wish:p:1')?.delivery).toBeUndefined();
    expect(res.problems).toContain('exact-denied');
    const hook = await renderHook(() => useNotifyStatus());
    expect(hook.result.current.exact).toBe('denied');
  });

  it('PLATFORM-Notify-13 with exact alarms granted a wish trigger has delivery alarmClock', async () => {
    plan(req({ key: 'wish:p:1', kind: 'wish', publicTitle: 'Reminder', when: { type: 'once', at: NOW + DAY } }));
    const res = await reconcile();
    expect(trig('lokin:wish:p:1')?.delivery).toBe('alarmClock');
    expect(res.problems).not.toContain('exact-denied');
  });

  it('PLATFORM-Notify-16 ensureChannels twice creates the six channel ids once each', async () => {
    jest.resetModules();
    const fake = require('./notify/helpers/fakeOs') as typeof import('./notify/helpers/fakeOs');
    fake.resetOs();
    (Platform as { OS: string }).OS = 'android';
    const { ensureChannels } = require('../notify/channels') as typeof import('../notify/channels');
    await ensureChannels();
    await ensureChannels();
    expect(fake.os.channels.sort()).toEqual(['alarm_novib_v1', 'alarm_v1', 'digest_v1', 'medicine_v1', 'reminder_v1', 'silent_v1', 'water_v1']);
  });

  it('PLATFORM-Notify-17 with refill off gadget, car and home pings still schedule', async () => {
    usePings.getState().set({ briefOn: false });
    usePings.getState().setRow('refill', false);
    plan(req({ key: 'refill:1', kind: 'refill' }), req({ key: 'gadget:1', kind: 'gadget' }), req({ key: 'car:1', kind: 'car' }), req({ key: 'home:1', kind: 'home' }));
    await reconcile();
    expect([...os.scheduled.keys()].sort()).toEqual(['lokin:car:1', 'lokin:gadget:1', 'lokin:home:1']);
  });

  it('PLATFORM-Notify-18 a fire time in the past with no inbox row becomes an inbox item at the fire time on launch', async () => {
    plan(req());
    await reconcile();
    const id = 'lokin:water:w:1';
    useLedger.setState((s) => ({ rows: { ...s.rows, [id]: { ...s.rows[id], nextFireAt: NOW - 2 * HOUR } } }));
    expect(useInbox.getState().items).toHaveLength(0);
    await reconcile('launch');
    const items = useInbox.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0].fireAt).toBe(NOW - 2 * HOUR);
  });

  it('PLATFORM-Notify-19 the same key and fire time from both listeners is one inbox item', async () => {
    const note = { date: NOW, request: { identifier: 'lokin:water:1', content: { title: 'T', body: 'B', data: { key: 'water:1', kind: 'water', to: 'Water', fireAt: NOW } }, trigger: null } };
    os.presented = [note];
    const stop = startNotify();
    await reconcile();
    os.received[0](note);
    await handleNotification(note as never);
    expect(useInbox.getState().items.filter((i) => i.kind === 'water')).toHaveLength(1);
    stop();
  });

  it('PLATFORM-Notify-21 a tap with to and params opens go(Person, { id })', () => {
    openFromNotification({ to: 'Person', params: { id: 'p1' } });
    expect(go).toHaveBeenCalledWith('Person', { id: 'p1' });
  });

  it('PLATFORM-Notify-21 a cold start tap opens the screen once the stores have loaded', async () => {
    const note = { date: NOW, request: { identifier: 'lokin:squad:1', content: { title: 'T', body: 'B', data: { key: 'squad:1', kind: 'squad', to: 'Person', params: { id: 'p9' }, fireAt: NOW } }, trigger: null } };
    os.lastResponse = { notification: note, actionIdentifier: 'default' };
    const stop = startNotify();
    await new Promise((r) => setTimeout(r, 0));
    expect(go).toHaveBeenCalledWith('Person', { id: 'p9' });
    stop();
    await reconcile();
  });

  it('PLATFORM-Notify-23 with Travel time on a move from Kolkata to Los Angeles reschedules daily requests to local time', async () => {
    configureNotify({ tz: () => 'Asia/Kolkata', deviceTz: () => 'Asia/Kolkata' });
    plan(req());
    await reconcile();
    expect(trig('lokin:water:w:1')).toMatchObject({ type: 'daily', hour: 8, minute: 0 });
    expect(useLedger.getState().rows['lokin:water:w:1'].nextFireAt).toBe(at(2027, 1, 16, 2, 30));
    configureNotify({ tz: () => LA, deviceTz: () => LA });
    await reconcile('active');
    // The repeating trigger is read in the phone zone, so it still rings at 08:00, now Los Angeles time.
    expect(trig('lokin:water:w:1')).toMatchObject({ type: 'daily', hour: 8, minute: 0 });
    expect(useLedger.getState().rows['lokin:water:w:1'].nextFireAt).toBe(at(2027, 1, 15, 16));
  });

  it('PLATFORM-Notify-24 with Travel time off the same move keeps the request in the home zone', async () => {
    configureNotify({ tz: () => 'Asia/Kolkata', deviceTz: () => LA });
    plan(req());
    await reconcile();
    const dates = [...os.scheduled.values()].map((r) => r.trigger as { type: string; date: number });
    expect(dates.length).toBeGreaterThan(0);
    expect(dates.every((t) => t.type === 'date')).toBe(true);
    expect(dates[0].date).toBe(at(2027, 1, 15, 2, 30) + DAY);
  });

  it('PLATFORM-Notify-26 a daily 02:30 request on the spring forward night fires once at 03:30', () => {
    const r = req({ when: { type: 'daily', min: 150 } });
    const occ = expand(r, at(2027, 3, 14, 0) - 8 * HOUR, 1, { tz: LA });
    const onDay = occ.filter((o) => o.key.includes('2027-03-14'));
    expect(onDay).toHaveLength(1);
    const wall = new Intl.DateTimeFormat('en-GB', { timeZone: LA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(onDay[0].at);
    expect(wall).toBe('03:30');
  });

  it('PLATFORM-Notify-27 a 29 Feb birthday in a common year with the 28 Feb choice fires 28 Feb at 00:00', () => {
    const r = req({ kind: 'wish', when: { type: 'yearly', month: 2, day: 29, min: 0, feb29: 'feb28' } });
    const occ = expand(r, at(2027, 1, 1), 366 * 2, { tz: UTC, max: 2 });
    expect(occ[0].at).toBe(at(2027, 2, 28));
  });

  it('PLATFORM-Notify-28 800 planned requests keep 450 with every medicine and wish and name the dropped keys', async () => {
    const os0 = Platform.OS; (Platform as { OS: string }).OS = 'android';
    try {
    const mk = (kind: PingRequest['kind'], n: number) => Array.from({ length: n }, (_, i) => req({ key: `${kind}:${i}`, kind, when: { type: 'once', at: NOW + (i + 1) * 10 * MIN }, title: `${kind}${i}`, publicTitle: 'Reminder' }));
    plan(...mk('medicine', 100), ...mk('wish', 100), ...mk('water', 600));
    const res = await reconcile();
    expect(Object.keys(useLedger.getState().rows)).toHaveLength(450);
    const kept = [...os.scheduled.keys()];
    expect(kept.filter((k) => k.startsWith('lokin:medicine:'))).toHaveLength(100);
    expect(kept.filter((k) => k.startsWith('lokin:wish:'))).toHaveLength(100);
    expect(res.problems).toContain('budget');
    expect(res.dropped).toHaveLength(350);
    expect(res.dropped.every((k) => k.startsWith('water:'))).toBe(true);
    } finally { (Platform as { OS: string }).OS = os0; }
  });

  it('PLATFORM-Notify-30 a cards notification in the foreground shows no banner and lands in the Inbox', async () => {
    usePings.getState().setRow('cards', true);
    const note = { date: NOW, request: { identifier: 'lokin:cards:1', content: { title: 'Cards', body: 'B', data: { key: 'cards:1', kind: 'cards', to: 'Main', fireAt: NOW } }, trigger: null } };
    const behavior = await handleNotification(note as never);
    expect(behavior).toMatchObject({ shouldShowBanner: false, shouldPlaySound: false });
    expect(useInbox.getState().items.map((i) => i.kind)).toEqual(['cards']);
  });
});
