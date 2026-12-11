import { expand, toTriggers } from '@/lib/notify';
import { atMin } from '@/lib/time';
import { create } from '@/lib/record';
import { useTestClock } from '../../../../test/clock';
import { snoozeLabel, snoozeFrom, newAlarm, type Alarm, type AlarmsData } from '../store';
import { migrateAlarmsV1, v1Seed } from '../legacy';
import { planAlarms } from '../planners';
import { testRequest } from '../actions';
import { alarmSub, sortAlarms } from '../store';
import type { HabitsData } from '@/features/habits/types';

const NOW = atMin('2026-12-10', 8 * 60); // 08:00, in the test zone
const at = () => Date.now();

const alarm = (o: Partial<Alarm>): Alarm => ({ ...create<Alarm>({ ...newAlarm({ label: 'A', timeMin: 420 }) } as never, 0), ...o });
const snap = (alarms: Alarm[], extra: Record<string, unknown> = {}) => ({ alarms: { alarms, legacyWish: null } as AlarmsData, ...extra });
const habits = (over: Partial<HabitsData> = {}): HabitsData => ({ habits: [], archived: [], ticks: [], snapshots: [], skips: [], celebrations: [], target: 1, settledThrough: '', ...over });

beforeEach(() => { useTestClock('2026-12-10T08:00'); });

describe('alarm planner', () => {
  it('TODAY-Alarms-03 a daily alarm is one daily request', () => {
    const [r] = planAlarms(snap([alarm({ id: 'a1' })]), at());
    expect(r.key).toBe('alarm:a1:ring');
    expect(r.when).toEqual({ type: 'daily', min: 420 });
  });
  it('TODAY-Alarms-04 Monday, Wednesday, Friday is one weekly request with weekdays 0, 2, 4', () => {
    const [r] = planAlarms(snap([alarm({ days: [true, false, true, false, true, false, false] })]), at());
    expect(r.when).toEqual({ type: 'weekly', days: [0, 2, 4], min: 420 });
  });
  it('TODAY-Alarms-05 Sunday only is weekday 6', () => {
    const [r] = planAlarms(snap([alarm({ days: [false, false, false, false, false, false, true] })]), at());
    expect(r.when).toMatchObject({ type: 'weekly', days: [6] });
  });
  it('an alarm that is off, deleted or has no days asks for nothing', () => {
    expect(planAlarms(snap([alarm({ on: false }), alarm({ deletedAt: 1 }), alarm({ days: [false, false, false, false, false, false, false] })]), at())).toEqual([]);
  });
  it('TODAY-Alarms-16 snooze 5 min, 3 times becomes follow-ups for the next ring', () => {
    const [r] = planAlarms(snap([alarm({ snooze: { gapMin: 5, times: 3 } })]), at());
    expect(r.followUps).toEqual({ gapMin: 5, times: 3 });
  });
  it('TODAY-Alarms-36 vibrate off on an Alarm style uses the quiet variant, Silent uses silent', () => {
    const [a] = planAlarms(snap([alarm({ style: 'Alarm', vibrate: false })]), at());
    const [b] = planAlarms(snap([alarm({ style: 'Silent' })]), at());
    expect(a.channel).toBe('alarm_novib');
    expect(b.channel).toBe('silent');
  });
  it('TODAY-Alarms-11 quiet hours hold an alarm back, TODAY-Alarms-12 quietHours true bypasses', () => {
    const quiet = { on: true, from: 1320, to: 360 };
    const ctx = { at: NOW, tz: 'UTC', quiet, briefOn: false, exact: true };
    const held = planAlarms(snap([alarm({ timeMin: 1350 })]), NOW);
    const bypass = planAlarms(snap([alarm({ timeMin: 1350, quietHours: true })]), NOW);
    expect(held[0].quiet).toBe('respect');
    expect(bypass[0].quiet).toBe('bypass');
    expect(toTriggers(bypass, ctx).length).toBeGreaterThan(0);
  });
  it('TODAY-Alarms-18 a habit paused by the day mode skips those days', () => {
    const h = { id: 'h', activeFrom: '2026-01-01', flameFrom: '2026-01-01', archivedAt: null, pauseIn: ['Sick'], days: [true, true, true, true, true, true, true], deletedAt: null, counts: true };
    const [r] = planAlarms(snap([alarm({ habitId: 'h', ping: 'habit' })], { habits: habits({ habits: [h as never] }), today: { modeDays: { '2026-12-10': 'Sick', '2026-12-11': 'Sick' } } }), at());
    expect(r.skip).toEqual(expect.arrayContaining(['2026-12-10', '2026-12-11']));
    const occ = expand(r, NOW, 3, { tz: 'UTC' });
    expect(occ.every((o) => o.at > atMin('2026-12-11', 24 * 60 - 1, 'UTC'))).toBe(true);
  });
  it('TODAY-Alarms-17 a habit already ticked today skips today only', () => {
    const h = { id: 'h', activeFrom: '2026-01-01', flameFrom: '2026-01-01', archivedAt: null, pauseIn: [], days: [true, true, true, true, true, true, true], deletedAt: null, counts: true };
    const tick = { id: 't', habitId: 'h', day: '2026-12-10', deletedAt: null };
    const [r] = planAlarms(snap([alarm({ habitId: 'h', ping: 'habit' })], { habits: habits({ habits: [h as never], ticks: [tick as never] }), today: { modeDays: {} } }), at());
    expect(r.skip).toEqual(['2026-12-10']);
  });
  it('TODAY-Alarms-21 a saver on a lit day rings tomorrow only, TODAY-Alarms-20 none on a rest day', () => {
    const h = { id: 'h', activeFrom: '2026-01-01', flameFrom: '2026-01-01', archivedAt: null, pauseIn: [], days: [true, true, true, true, true, true, true], deletedAt: null, counts: true };
    const tick = { id: 't', habitId: 'h', day: '2026-12-10', deletedAt: null };
    const saver = alarm({ kind: 'saver', timeMin: 1260, ping: 'habit' });
    const lit = planAlarms(snap([saver], { habits: habits({ habits: [h as never], ticks: [tick as never] }), today: { modeDays: {} } }), at());
    expect(lit[0].when).toEqual({ type: 'once', at: atMin('2026-12-11', 1260) });
    const open = planAlarms(snap([saver], { habits: habits({ habits: [h as never] }), today: { modeDays: {} } }), at());
    expect(open[0].when).toEqual({ type: 'once', at: atMin('2026-12-10', 1260) });
  });
  it('TODAY-Alarms-23 an interval alarm on Monday to Friday has no Saturday', () => {
    const w = alarm({ kind: 'interval', timeMin: 540, endMin: 1200, gapMin: 90, days: [true, true, true, true, true, false, false], ping: 'water' });
    const [r] = planAlarms(snap([w]), at());
    expect(r.when).toEqual({ type: 'interval', fromMin: 540, toMin: 1200, gapMin: 90, days: [0, 1, 2, 3, 4] });
  });
  it('C10 a habit alarm opens that habit with its id', () => {
    const [r] = planAlarms(snap([alarm({ habitId: 'h1', ping: 'habit' })]), at());
    expect(r.to).toBe('Habit');
    expect(r.params).toEqual({ id: 'h1' });
  });
  it('TODAY-Alarms-20 a saver on a rest day (nothing planned) asks for nothing today', () => {
    const h = { id: 'h', activeFrom: '2026-01-01', flameFrom: '2026-01-01', archivedAt: null, pauseIn: ['Sick'], days: [true, true, true, true, true, true, true], deletedAt: null, counts: true };
    const saver = alarm({ kind: 'saver', timeMin: 1260, ping: 'habit' });
    const out = planAlarms(snap([saver], { habits: habits({ habits: [h as never] }), today: { modeDays: { '2026-12-10': 'Sick' } } }), at());
    expect(out.every((r) => r.when.type === 'once' && r.when.at >= atMin('2026-12-11', 0))).toBe(true);
  });
  it('TODAY-Alarms-19 skip on holidays leaves out days off from the Calendar', () => {
    const a = alarm({ id: 'a1', skipHolidays: true });
    const [r] = planAlarms(snap([a]), at(), { isDayOff: (d) => d === '2026-12-25' || d === '2026-12-11', waterDone: () => false });
    expect(r.skip).toEqual(expect.arrayContaining(['2026-12-11']));
    const occ = expand(r, NOW, 7);
    expect(occ.some((o) => o.key.endsWith('@2026-12-11'))).toBe(false);
    expect(occ.some((o) => o.key.endsWith('@2026-12-12'))).toBe(true);
    const [plain] = planAlarms(snap([alarm({ id: 'a2' })]), at(), { isDayOff: () => true, waterDone: () => false });
    expect(plain.skip ?? []).toEqual([]);
  });
  it('TODAY-Alarms-22 an interval water alarm stops for today once the goal is reached', () => {
    const w = alarm({ kind: 'interval', timeMin: 540, endMin: 1200, gapMin: 90, ping: 'water' });
    const [r] = planAlarms(snap([w]), at(), { isDayOff: () => false, waterDone: () => true });
    expect(r.skip).toEqual(['2026-12-10']);
    const [open] = planAlarms(snap([w]), at(), { isDayOff: () => false, waterDone: () => false });
    expect(open.skip ?? []).toEqual([]);
  });
  it('ring again until I tick it (C12), with snooze off, follows up 3 times at 5 minutes', () => {
    const [r] = planAlarms(snap([alarm({ ringUntilTicked: true })]), at());
    expect(r.followUps).toEqual({ gapMin: 5, times: 3 });
    const [off] = planAlarms(snap([alarm({})]), at());
    expect(off.followUps).toBeUndefined();
  });
  it('AlarmEdit-15 the test alarm rings once, ahead of now, on the chosen channel', () => {
    const r = testRequest({ label: 'Gym', style: 'Alarm', vibrate: true, to: 'Main' }, NOW);
    expect(r.when).toEqual({ type: 'once', at: NOW + 10_000 });
    expect(r.channel).toBe('alarm');
  });
});

describe('alarm model', () => {
  it('TODAY-AlarmEdit-01 a new alarm is a plain notification with no snooze', () => {
    const a = newAlarm();
    expect(a.style).toBe('Notification');
    expect(a.snooze.times).toBe(0);
    expect(a.sound).toBe('default');
    expect(snoozeLabel(a.snooze)).toBe('Off');
  });
  it('TODAY-AlarmEdit-11 snooze labels round trip', () => {
    expect(snoozeFrom('10 min, 3 times')).toEqual({ gapMin: 10, times: 3 });
    expect(snoozeLabel({ gapMin: 5, times: 5 })).toBe('5 min, 5 times');
  });
  it('TODAY-Alarms-02 the list sorts by time with off alarms last', () => {
    const l = [alarm({ timeMin: 420 }), alarm({ timeMin: 360 }), alarm({ timeMin: 300, on: false })];
    expect(sortAlarms(l).map((a) => a.timeMin)).toEqual([360, 420, 300]);
    expect(alarmSub(alarm({ days: [true, true, true, true, true, true, false] }))).toBe('A. Monday to Saturday. Notification');
  });
});

describe('migration', () => {
  it('TODAY-Alarms-28 the birthday alarm leaves the store and its switch is kept', () => {
    const v1 = v1Seed();
    const edited = { alarms: v1.alarms.map((a) => (a.id === 'bday' ? { ...a, on: false } : a)).concat({ ...v1.alarms[0], id: 'mine', label: 'Mine', minutes: 400 }) };
    const out = migrateAlarmsV1(edited as never, { now: 5, dropSeed: true } as never) as unknown as AlarmsData;
    expect(out.alarms.map((a) => a.label)).toEqual(['Mine']);
    expect(out.legacyWish).toBe(false);
    expect(out.alarms[0]).toMatchObject({ timeMin: 400, style: 'Alarm', snooze: { gapMin: 5, times: 3 }, sound: 'default', ping: 'habit' });
  });
  it('PLATFORM-Store-03 an untouched v1 sample is dropped', () => {
    const out = migrateAlarmsV1(v1Seed() as never, { now: 5, dropSeed: true } as never) as unknown as AlarmsData;
    expect(out.alarms).toEqual([]);
  });
});
