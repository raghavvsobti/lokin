/* Today's alarms and reminders on the real notify engine, with a fake OS (spec: the scheduling contract). */
import { AppState } from 'react-native';

import { newAlarm, useAlarms, type Alarm } from '@/features/alarms/store';
import { setAlarmOn } from '@/features/alarms/actions';
import { archiveHabit, addHabit } from '@/features/habits/actions';
import { planAlarms, planReminders } from '@/features/alarms/planners';
import { useTasks, empty as tasksEmpty } from '@/features/tasks/store';
import { useInbox } from '@/lib/inbox';
import { expand, reconcile, registerPlanner, startNotify, usePings, type PingRequest } from '@/lib/notify';
import { configureNotify } from '@/lib/notify/env';
import { resetPlanners } from '@/lib/notify/engine';
import { useLedger } from '@/lib/notify/ledger';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { freshNotify, MIN } from '../../../lib/__tests__/notify/helpers/setup';
import { os } from '../../../lib/__tests__/notify/helpers/fakeOs';

jest.mock('expo-notifications', () => require('../../../lib/__tests__/notify/helpers/fakeOs').notificationsMock);

const NOW = atMin('2027-01-15', 8 * 60, 'UTC');
const setNow = (at: number, tz = 'UTC', deviceTz = tz) => configureNotify({ now: () => at, tz: () => tz, deviceTz: () => deviceTz });
const mk = (o: Partial<Alarm>): Alarm => create<Alarm>(newAlarm({ label: 'A', timeMin: 7 * 60, ...o }) as never);
const alarmsOf = (...a: Alarm[]) => useAlarms.setState({ alarms: a, legacyWish: null, legacyRecapMin: null });
const ids = () => [...os.scheduled.keys()].sort();

beforeEach(() => {
  registry.resetAll();
  freshNotify();
  setNow(NOW);
  resetPlanners();
  registerPlanner('alarms', ['alarms', 'habits', 'today'], (s, at) => planAlarms(s, at));
  registerPlanner('tasks', ['tasks'], planReminders);
  alarmsOf();
  useTasks.setState(tasksEmpty());
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('alarms on the engine', () => {
  it('TODAY-Alarms-06 desired {A, B} against scheduled {B, C} creates A, cancels C and keeps B', async () => {
    const a = mk({ label: 'A' }), b = mk({ label: 'B', timeMin: 8 * 60 }), c = mk({ label: 'C', timeMin: 9 * 60 });
    alarmsOf(b, c);
    await reconcile();
    expect(ids()).toEqual([`lokin:alarm:${b.id}:ring`, `lokin:alarm:${c.id}:ring`].sort());
    alarmsOf(a, b);
    const res = await reconcile();
    expect(ids()).toEqual([`lokin:alarm:${a.id}:ring`, `lokin:alarm:${b.id}:ring`].sort());
    expect(res).toMatchObject({ scheduled: 1, cancelled: 1, kept: 1 });
  });

  it('TODAY-Alarms-07 three reconcile calls at once run one after the other, the later two share one run', async () => {
    let calls = 0;
    registerPlanner('alarms', [], () => { calls += 1; return []; });
    await Promise.all([reconcile(), reconcile(), reconcile()]);
    expect(calls).toBe(2);
  });

  it('TODAY-Alarms-08 on, off, on within 100 ms ends with exactly one set of ids and no orphans', async () => {
    const a = mk({ on: false });
    alarmsOf(a);
    await Promise.all([setAlarmOn(a.id, true), setAlarmOn(a.id, false), setAlarmOn(a.id, true)]);
    expect(useAlarms.getState().alarms[0].on).toBe(true);
    expect(ids()).toEqual([`lokin:alarm:${a.id}:ring`]);
    expect(Object.keys(useLedger.getState().rows)).toEqual([`lokin:alarm:${a.id}:ring`]);
  });

  it('TODAY-Alarms-09 switching the water ping kind off cancels every water id', async () => {
    alarmsOf(mk({ label: 'Water', kind: 'interval', timeMin: 540, endMin: 1200, gapMin: 90, ping: 'water', to: 'Water' }), mk({ label: 'Gym' }));
    await reconcile();
    expect(ids().some((i) => i.includes(':interval'))).toBe(true);
    usePings.getState().setRow('water', false);
    await reconcile();
    expect(ids().some((i) => i.includes(':interval'))).toBe(false);
    expect(ids()).toHaveLength(1);
  });

  it('TODAY-Alarms-10 switching the water ping kind back on brings the water ids back', async () => {
    alarmsOf(mk({ label: 'Water', kind: 'interval', timeMin: 540, endMin: 1200, gapMin: 90, ping: 'water', to: 'Water' }));
    usePings.getState().setRow('water', false);
    await reconcile();
    expect(os.scheduled.size).toBe(0);
    usePings.getState().setRow('water', true);
    await reconcile();
    expect(ids().some((i) => i.includes(':interval'))).toBe(true);
  });

  it('TODAY-AlarmEdit-12 archiving a habit switches its alarm off and its notifications are cancelled', async () => {
    const hid = addHabit({ name: 'Gym', time: 7 * 60 });
    const other = mk({ label: 'Other' });
    const a = mk({ label: 'Gym', habitId: hid, ping: 'habit' });
    alarmsOf(a, other);
    await reconcile();
    expect(ids()).toContain(`lokin:alarm:${a.id}:ring`);
    archiveHabit(hid);
    await reconcile();
    expect(useAlarms.getState().alarms.find((x) => x.id === a.id)!).toMatchObject({ on: false, deletedAt: null });
    expect(ids()).toEqual([`lokin:alarm:${other.id}:ring`]);
  });

  it('TODAY-Alarms-24 460 desired notifications keep 450 and the result lists what was dropped', async () => {
    // 92 alarms on 5 weekdays each: one weekly trigger per weekday.
    const days = [true, true, true, true, true, false, false];
    alarmsOf(...Array.from({ length: 92 }, (_, i) => mk({ label: `A${i}`, timeMin: i * 10, days })));
    const res = await reconcile();
    expect(os.scheduled.size).toBe(450);
    expect(res.problems).toContain('budget');
    expect(res.dropped.length).toBeGreaterThan(0);
    expect(res.dropped.length).toBeLessThanOrEqual(10);
  });

  it('TODAY-Alarms-25 coming back to the app after the zone changed runs a full reconcile', async () => {
    let onChange: (s: string) => void = () => undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_t: string, cb: (s: string) => void) => { onChange = cb; return { remove: jest.fn() }; }) as never);
    // A Kolkata zone on a UTC phone is planned as dated triggers, so the schedule depends on the zone.
    alarmsOf(mk({ label: 'Wake' }));
    const stop = startNotify();
    await reconcile();
    const before = JSON.stringify([...os.scheduled.values()].map((r) => r.trigger));
    const calls = os.scheduleCalls.length;
    setNow(NOW, 'Asia/Kolkata', 'UTC');
    onChange('active');
    await reconcile();
    stop();
    expect(os.scheduleCalls.length).toBeGreaterThan(calls);
    expect(JSON.stringify([...os.scheduled.values()].map((r) => r.trigger))).not.toBe(before);
  });

  it('TODAY-Alarms-26 on the Berlin spring-forward day a 02:30 alarm still rings, at 03:30', () => {
    const day = '2027-03-28';
    const [r] = planAlarms({ alarms: { alarms: [mk({ timeMin: 150 })], legacyWish: null, legacyRecapMin: null } }, atMin(day, 0, 'Europe/Berlin') - 3600_000);
    const fires = expand(r, atMin(day, 0, 'Europe/Berlin') - 3600_000, 2, { tz: 'Europe/Berlin' }).filter((o) => o.key.includes(`@${day}`));
    expect(fires).toHaveLength(1);
    expect(fires[0].at).toBe(Date.UTC(2027, 2, 28, 1, 30));
  });

  it('TODAY-Alarms-27 on the Berlin fall-back day a 02:30 alarm rings once', () => {
    const day = '2027-10-31';
    const from = atMin(day, 0, 'Europe/Berlin') - 3600_000;
    const [r] = planAlarms({ alarms: { alarms: [mk({ timeMin: 150 })], legacyWish: null, legacyRecapMin: null } }, from);
    const fires = expand(r, from, 2, { tz: 'Europe/Berlin' }).filter((o) => o.key.includes(`@${day}`));
    expect(fires).toHaveLength(1);
  });

  it('TODAY-Alarms-29 a monthly request on day 31 lands on 31 Jan, 28 Feb and 31 Mar', () => {
    const req: PingRequest = { key: 'task:m:repeat', kind: 'task', ownerId: 'm', when: { type: 'monthly', day: 31, min: 540 }, title: 'Rent', body: '', to: 'Tasks' };
    const days = expand(req, atMin('2027-01-01', 0, 'UTC'), 90, { tz: 'UTC' }).map((o) => new Date(o.at).toISOString().slice(0, 10));
    expect(days).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });

  it('TODAY-Alarms-30 a yearly 29 Feb request lands on 29 Feb 2028 and 28 Feb 2029', () => {
    const req: PingRequest = { key: 'task:y:repeat', kind: 'task', ownerId: 'y', when: { type: 'yearly', month: 2, day: 29, min: 540 }, title: 'Plan ends', body: '', to: 'Tasks' };
    const days = expand(req, atMin('2027-12-01', 0, 'UTC'), 800, { tz: 'UTC' }).map((o) => new Date(o.at).toISOString().slice(0, 10));
    expect(days).toEqual(['2028-02-29', '2029-02-28']);
  });

  it('TODAY-Alarms-41 rings that fired while the app was closed reach the Inbox once each, at most 50', async () => {
    alarmsOf(...Array.from({ length: 70 }, (_, i) => mk({ label: `A${i}`, timeMin: 8 * 60 + i })));
    await reconcile();
    setNow(NOW + 26 * 60 * MIN);
    await reconcile('launch');
    const first = useInbox.getState().items.length;
    expect(first).toBe(50);
    await reconcile('launch');
    expect(useInbox.getState().items).toHaveLength(first);
  });
});

describe('reminders on the engine', () => {
  const rem = (o: Record<string, unknown>) => useTasks.getState().saveReminder({ title: 'Call bank', from: '', trigger: 'Time', date: '2027-01-15', time: 19 * 60, place: '', person: '', repeat: 'Never', nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '', ...o } as never);

  it('TODAY-RemindEdit-17 editing a reminder time removes the old notification and adds the new one', async () => {
    const id = rem({});
    await reconcile();
    const oldTriggers = [...os.scheduled.values()].map((r) => JSON.stringify(r.trigger));
    rem({ id, time: 20 * 60 });
    await reconcile();
    const now = [...os.scheduled.values()].map((r) => JSON.stringify(r.trigger));
    expect(now).toHaveLength(1);
    expect(now[0]).not.toBe(oldTriggers[0]);
    expect(os.cancelCalls.length + os.scheduleCalls.length).toBeGreaterThan(1);
    expect((os.scheduled.get(`lokin:task:${id}:at`)!.trigger as { date: number }).date).toBe(atMin('2027-01-15', 20 * 60, 'UTC'));
  });

  it('TODAY-RemindEdit-18 a one-off at 19:00 moves with the phone from Berlin to Kolkata and rings at 19:00 Kolkata', async () => {
    useTestClock('2027-01-15T08:00', 'Europe/Berlin');
    setNow(atMin('2027-01-15', 8 * 60, 'Europe/Berlin'), 'Europe/Berlin');
    const id = rem({});
    await reconcile();
    expect((os.scheduled.get(`lokin:task:${id}:at`)!.trigger as { date: number }).date).toBe(atMin('2027-01-15', 19 * 60, 'Europe/Berlin'));
    useTestClock('2027-01-15T08:00', 'Asia/Kolkata');
    setNow(atMin('2027-01-15', 8 * 60, 'Asia/Kolkata'), 'Asia/Kolkata');
    await reconcile();
    expect((os.scheduled.get(`lokin:task:${id}:at`)!.trigger as { date: number }).date).toBe(atMin('2027-01-15', 19 * 60, 'Asia/Kolkata'));
  });

  it('TODAY-RemindEdit-19 a 02:30 reminder on the Berlin spring-forward day is not skipped', async () => {
    useTestClock('2027-03-27T20:00', 'Europe/Berlin');
    setNow(atMin('2027-03-27', 20 * 60, 'Europe/Berlin'), 'Europe/Berlin');
    const id = rem({ date: '2027-03-28', time: 150 });
    await reconcile();
    const t = os.scheduled.get(`lokin:task:${id}:at`);
    expect(t).toBeTruthy();
    expect((t!.trigger as { date: number }).date).toBe(Date.UTC(2027, 2, 28, 1, 30));
  });

  it('TODAY-RemindEdit-20 when the schedule is full a new reminder is still saved and the result says it was dropped', async () => {
    for (let i = 0; i < 450; i++) rem({ title: `R${i}`, time: 9 * 60 + (i % 600), date: '2027-01-16' });
    const id = rem({ title: 'Late one', date: '2027-02-20', time: 10 * 60 });
    const res = await reconcile();
    expect(useTasks.getState().reminders.find((r) => r.id === id)).toBeTruthy();
    expect(os.scheduled.size).toBe(450);
    expect(res.problems).toContain('budget');
    expect(res.dropped.some((k) => k.startsWith(`task:${id}:`))).toBe(true);
  });
});
