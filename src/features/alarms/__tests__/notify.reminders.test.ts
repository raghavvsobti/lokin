/**
 * Calls, alarms and reminders end to end, on a phone in Dubai (UTC+4): the real planners through
 * the engine into a fake OS. Runs once per test zone, so the process zone never leaks in.
 */
import { create } from '@/lib/record';
import { reconcile, registerPlanner, sendTestPing, startNotify, usePings, type Snap } from '@/lib/notify';
import { configureNotify } from '@/lib/notify/env';
import { resetPlanners } from '@/lib/notify/engine';
import { useLedger } from '@/lib/notify/ledger';
import { toRings } from '@/lib/notify/ring';
import { go } from '@/lib/routes';
import type { Ms } from '@/lib/time';
import { planSquad } from '@/features/squad/planners';
import { empty as emptySquad, type CallLog, type Person, type SquadData } from '@/features/squad/store';
import type { Reminder, TasksData } from '@/features/tasks/types';
import { os } from '@/lib/__tests__/notify/helpers/fakeOs';
import { freshNotify } from '@/lib/__tests__/notify/helpers/setup';
import { useTestClock } from '../../../../test/clock';
import { planAlarms, planBrief, planReminders } from '../planners';
import { newAlarm, type Alarm, type AlarmsData } from '../store';

jest.mock('expo-notifications', () => require('../../../lib/__tests__/notify/helpers/fakeOs').notificationsMock);
jest.mock('@/lib/routes', () => ({ ...jest.requireActual('@/lib/routes'), go: jest.fn() }));

const DUBAI = 'Asia/Dubai';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const utc = (y: number, mo: number, d: number, h: number, mi = 0): Ms => Date.UTC(y, mo - 1, d, h, mi);

type World = { squad: SquadData; alarms: AlarmsData; tasks: TasksData };
let world: World;
let at: Ms;

const person = (o: Partial<Person>): Person => create<Person>({ name: 'Asha Rao', rel: 'Friend', everyDays: null, ...o } as never, at);
const call = (personId: string, when: Ms): CallLog => create<CallLog>({ personId, at: when, source: 'manual' }, at);
const alarm = (o: Partial<Alarm>): Alarm => create<Alarm>({ ...newAlarm({ label: 'Wake up', timeMin: 360 }), ...o } as never, at);
const reminder = (o: Partial<Reminder>): Reminder => create<Reminder>({
  title: 'Pay rent', from: '', trigger: 'Time', date: '2026-12-21', time: 9 * 60, place: '', person: '', repeat: 'Never', nudge: 'None',
  style: 'Notification', snooze: '10 min', list: 'Home', note: '', ...o,
} as never, at);

/** Set the clock to a wall time in Dubai, and the phone to Dubai. */
function dubai(iso: string): Ms {
  at = useTestClock(iso, DUBAI);
  configureNotify({ now: () => at, tz: () => DUBAI, deviceTz: () => DUBAI });
  return at;
}

/** The real planners, reading `world` and the Pings switches. */
function planWorld(): void {
  resetPlanners();
  registerPlanner('squad', [], (_s, t) => planSquad(world.squad, t));
  registerPlanner('alarms', [], (_s, t) => planAlarms({ alarms: world.alarms } as Snap, t));
  registerPlanner('tasks', [], (_s, t) => planReminders({ tasks: world.tasks } as Snap, t));
  registerPlanner('brief', [], (_s, t) => planBrief({ pings: usePings.getState() } as Snap, t));
}

const ids = (prefix: string) => [...os.scheduled.keys()].filter((k) => k.startsWith(prefix)).sort();
const trigger = (id: string) => os.scheduled.get(id)?.trigger as Record<string, unknown> | undefined;
const fireAt = (id: string) => useLedger.getState().rows[id]?.nextFireAt;

beforeEach(() => {
  freshNotify();
  dubai('2026-12-21T10:00');
  world = { squad: emptySquad(), alarms: { alarms: [], legacyWish: null, legacyRecapMin: null, roast: 'Hinglish' as const }, tasks: { reminders: [], todos: [] } as unknown as TasksData };
  planWorld();
  (go as jest.Mock).mockClear();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('reminders on a phone in Dubai', () => {
  it('REM-01 with Daily brief on (the default) the morning and night brief are scheduled, at 7:00 am and 9:30 pm Dubai', async () => {
    expect(usePings.getState().briefOn).toBe(true);
    await reconcile();
    expect(trigger('lokin:brief:today:morning')).toMatchObject({ type: 'daily', hour: 7, minute: 0, channelId: 'digest_v1' });
    expect(trigger('lokin:brief:today:night')).toMatchObject({ type: 'daily', hour: 21, minute: 30 });
    // 10:00 am now, so the next morning brief is tomorrow 7:00 Dubai = 03:00 UTC.
    expect(fireAt('lokin:brief:today:morning')).toBe(utc(2026, 12, 22, 3));
    expect(fireAt('lokin:brief:today:night')).toBe(utc(2026, 12, 21, 17, 30));
  });

  it('REM-02 a call that falls due today rings at 6:00 pm Dubai (Daily brief off), and inside the brief when it is on', async () => {
    const p = person({ id: 'p1', everyDays: 7 } as Partial<Person>);
    world.squad = { ...emptySquad(), people: [p], calls: [call('p1', at - 7 * DAY)] };
    await reconcile();
    // Daily brief on: the call nudge folds into the brief, and the brief itself rings.
    expect(ids('lokin:squad:')).toEqual([]);
    expect(ids('lokin:brief:')).toHaveLength(2);

    usePings.getState().set({ briefOn: false });
    await reconcile();
    expect(ids('lokin:squad:')).toEqual(['lokin:squad:p1:call']);
    expect(trigger('lokin:squad:p1:call')).toMatchObject({ type: 'date', date: utc(2026, 12, 21, 14), channelId: 'reminder_v1' });
    expect(os.scheduled.get('lokin:squad:p1:call')?.content).toMatchObject({ data: { to: 'Person', params: { id: 'p1' } } });
  });

  it('REM-03 the birthday wish rings at 12:00 am in the friend\'s zone, exact, through quiet hours', async () => {
    configureNotify({ quiet: () => ({ on: true, from: 22 * 60, to: 6 * 60 }) });
    world.squad = { ...emptySquad(), people: [
      person({ id: 'dxb', birthday: { d: 22, m: 11 }, tz: DUBAI }),
      person({ id: 'ind', name: 'Kabir', birthday: { d: 22, m: 11 }, tz: 'Asia/Kolkata' }),
    ] };
    await reconcile();
    // Same zone as the phone: one native yearly trigger at 00:00 on 22 December (month counts from 0).
    expect(trigger('lokin:wish:dxb:mid')).toMatchObject({ type: 'yearly', month: 11, day: 22, hour: 0, minute: 0, delivery: 'alarmClock', channelId: 'medicine_v1' });
    expect(fireAt('lokin:wish:dxb:mid')).toBe(utc(2026, 12, 21, 20));
    // A friend in India: midnight there is 10:30 pm in Dubai, as a dated trigger.
    expect(trigger('lokin:wish:ind:mid@2026-12-22')).toMatchObject({ type: 'date', date: utc(2026, 12, 21, 18, 30), delivery: 'alarmClock' });
  });

  it('REM-04 an alarm at 6:00 am rings at 6:00 Dubai with its snooze rings, and an edit replaces it without a duplicate', async () => {
    world.alarms = { ...world.alarms, alarms: [alarm({ id: 'wake', style: 'Notification', snooze: { gapMin: 5, times: 3 } } as Partial<Alarm>)] };
    await reconcile();
    const first = ids('lokin:alarm:wake:');
    expect(first[0]).toBe('lokin:alarm:wake:ring@2026-12-22');
    expect(trigger(first[0]!)).toMatchObject({ type: 'date', date: utc(2026, 12, 22, 2) });
    expect(first).toContain('lokin:alarm:wake:ring@2026-12-22+f3');

    world.alarms = { ...world.alarms, alarms: [{ ...world.alarms.alarms[0]!, timeMin: 6 * 60 + 30, snooze: { gapMin: 5, times: 0 } }] };
    await reconcile();
    await reconcile();
    // Without snooze it is one repeating daily trigger: every dated ring and snooze ring of the old plan is gone.
    expect(ids('lokin:alarm:wake:')).toEqual(['lokin:alarm:wake:ring']);
    expect(trigger('lokin:alarm:wake:ring')).toMatchObject({ type: 'daily', hour: 6, minute: 30 });
    expect(fireAt('lokin:alarm:wake:ring')).toBe(utc(2026, 12, 22, 2, 30));
  });

  it('REM-05 logging a call moves the call nudge to the next due day: still one, never two', async () => {
    usePings.getState().set({ briefOn: false });
    world.squad = { ...emptySquad(), people: [person({ id: 'p1', everyDays: 7 } as Partial<Person>)], calls: [call('p1', at - 7 * DAY)] };
    await reconcile();
    world.squad = { ...world.squad, calls: [...world.squad.calls, call('p1', at)] };
    await reconcile();
    expect(ids('lokin:squad:')).toEqual(['lokin:squad:p1:call']);
    expect(trigger('lokin:squad:p1:call')).toMatchObject({ date: utc(2026, 12, 28, 14) });
  });

  it('REM-06 a one-off time already past is never handed to the OS, so it cannot fire at once', async () => {
    usePings.getState().set({ briefOn: false });
    dubai('2026-12-21T19:00');
    world.tasks = { ...world.tasks, reminders: [reminder({ id: 'r-past', time: 9 * 60 } as Partial<Reminder>), reminder({ id: 'r-late', time: 21 * 60 } as Partial<Reminder>)] };
    // Due today, but 6 pm is gone: no nudge today.
    world.squad = { ...emptySquad(), people: [person({ id: 'p1', everyDays: 7 } as Partial<Person>)], calls: [call('p1', at - 7 * DAY)] };
    await reconcile();
    expect(ids('lokin:task:r-past')).toEqual([]);
    expect(ids('lokin:squad:')).toEqual([]);
    expect(trigger('lokin:task:r-late:at')).toMatchObject({ type: 'date', date: utc(2026, 12, 21, 17) });
    for (const r of os.scheduled.values()) if (r.trigger.type === 'date') expect(r.trigger.date as number).toBeGreaterThan(at);
  });

  it('REM-07 tapping the wish opens Midnight for that friend', async () => {
    jest.useFakeTimers({ now: at });
    world.squad = { ...emptySquad(), people: [person({ id: 'p9', birthday: { d: 22, m: 11 }, tz: DUBAI })] };
    const stop = startNotify();
    try {
      await reconcile();
      const req = os.scheduled.get('lokin:wish:p9:mid')!;
      os.responses[0]!({ notification: { date: utc(2026, 12, 21, 20), request: { identifier: req.identifier, content: req.content, trigger: req.trigger } }, actionIdentifier: 'expo.modules.notifications.actions.DEFAULT' });
      expect(go).toHaveBeenCalledWith('Midnight', { id: 'p9' });
    } finally {
      stop();
    }
  });

  it('REM-08 answering an alarm on the ringer opens a screen that exists', () => {
    const base = { ownerId: 'a', kind: 'alarm' as const, title: 'Wake up', body: 'Wake up', channel: 'alarm' as const, when: { type: 'daily' as const, min: 360 } };
    const url = (to: string, params?: Record<string, string>) => toRings([{ ...base, key: `alarm:${to}`, to, params }], at, DUBAI)[0]!.url;
    expect(url('Main')).toBe('betterish://');
    expect(url('People')).toBe('betterish://squad');
    expect(url('Habit', { id: 'h1' })).toBe('betterish://Habit?id=h1');
    expect(toRings([{ ...base, key: 'k', to: 'Main' }], at, DUBAI)[0]!.at).toBe(utc(2026, 12, 22, 2));
  });

  it('REM-09 a repeating alarm left behind by an older build is cancelled, so it no longer rings twice', async () => {
    os.scheduled.set('3f2a-old-uuid', { identifier: '3f2a-old-uuid', content: { title: 'Wake up', data: { kind: 'alarm', to: 'Main' } }, trigger: { type: 'daily', hour: 6, minute: 0, channelId: 'alarms' } });
    world.alarms = { ...world.alarms, alarms: [alarm({ id: 'wake' } as Partial<Alarm>)] };
    await reconcile();
    expect(os.scheduled.has('3f2a-old-uuid')).toBe(false);
    expect(ids('lokin:alarm:wake:')).toEqual(['lokin:alarm:wake:ring']);
  });

  it('REM-10 Send a test ping survives a reconcile that runs before it fires', async () => {
    expect(await sendTestPing()).toBe('sent');
    await reconcile('active');
    expect(os.scheduled.has('lokin:test-ping')).toBe(true);
  });
});
