import '@/features';
import { newAlarm, type Alarm, type AlarmsData } from '@/features/alarms/store';
import { planAlarms } from '@/features/alarms/planners';
import { makeHabit } from '@/features/habits/__tests__/helpers';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useSquad, empty as squadEmpty } from '@/features/squad/store';
import { useTasks, empty as tasksEmpty } from '@/features/tasks/store';
import { expand } from '@/lib/notify';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { addDays, atMin } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { buildBrief } from '../brief';
import { makeBriefInput } from '../briefInput';
import { setMode } from '../actions';
import { useToday, empty as todayEmpty } from '../store';

beforeEach(() => {
  useTestClock('2026-12-10T08:00');
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
  useSquad.setState(squadEmpty());
  useTasks.setState(tasksEmpty());
});

const alarm = (o: Partial<Alarm>): Alarm => ({ ...create<Alarm>({ ...newAlarm({ label: 'A', timeMin: 420 }) } as never, 0), ...o });
const snap = (alarms: Alarm[], extra: Record<string, unknown> = {}) => ({ alarms: { alarms, legacyWish: null } as AlarmsData, ...extra });

describe('Brief on a leap day birthday', () => {
  it('TODAY-Brief-09 a 29 February birthday set to 28 February turns a year older at midnight on 27 February 2027', () => {
    useTestClock('2027-02-27T09:00');
    useHabits.setState({ habits: [makeHabit({ id: 'g', name: 'Gym', time: 20 * 60 })] });
    useSquad.getState().addPerson({ name: 'Leah Park', rel: 'Friend', birthday: { m: 1, d: 29, feb29: 'feb28' } });
    const at = Date.now();
    const input = makeBriefInput({ habits: useHabits.getState(), tasks: useTasks.getState(), today: useToday.getState() }, at);
    expect(input.birthdayTomorrow).toBe('Leah');
    const lines = buildBrief('morning', input, 9 * 60).lines.map((l) => l.text);
    expect(lines).toContain('Leah turns a year older at midnight.');
  });

  it('TODAY-Brief-09 the same person set to 1 March has no such line on 27 February 2027', () => {
    useTestClock('2027-02-27T09:00');
    useHabits.setState({ habits: [makeHabit({ id: 'g', name: 'Gym', time: 20 * 60 })] });
    useSquad.getState().addPerson({ name: 'Leah Park', rel: 'Friend', birthday: { m: 1, d: 29, feb29: 'mar1' } });
    const input = makeBriefInput({ habits: useHabits.getState(), tasks: useTasks.getState(), today: useToday.getState() }, Date.now());
    expect(input.birthdayTomorrow).toBeNull();
    expect(buildBrief('morning', input, 9 * 60).lines.map((l) => l.text).join(' ')).not.toMatch(/year older/);
  });
});

describe('Modes and alarms', () => {
  const habit = (over = {}) => makeHabit({ id: 'h', name: 'Gym', pauseIn: ['Sick'], ...over });
  const NOW = atMin('2026-12-10', 8 * 60);

  it('TODAY-Modes-07 a habit alarm does not ring on the days a mode pauses its habit', () => {
    const modeDays = { '2026-12-10': 'Sick', '2026-12-11': 'Sick' } as const;
    const [r] = planAlarms(snap([alarm({ habitId: 'h', ping: 'habit', timeMin: 9 * 60 })], { habits: { ...habitsEmpty(), habits: [habit()] }, today: { ...todayEmpty(), modeDays } }), NOW);
    const days = expand(r, NOW, 4, { tz: 'UTC' }).map((o) => new Date(o.at).toISOString().slice(0, 10));
    expect(days).not.toContain('2026-12-10');
    expect(days).not.toContain('2026-12-11');
    expect(days).toContain('2026-12-12');
  });

  it('TODAY-Modes-07 on a normal day the same alarm does ring', () => {
    const [r] = planAlarms(snap([alarm({ habitId: 'h', ping: 'habit', timeMin: 9 * 60 })], { habits: { ...habitsEmpty(), habits: [habit()] }, today: todayEmpty() }), NOW);
    const days = expand(r, NOW, 2, { tz: 'UTC' }).map((o) => new Date(o.at).toISOString().slice(0, 10));
    expect(days).toContain('2026-12-10');
  });

  it('TODAY-Modes-08 a medicine alarm still rings in Sick mode', () => {
    const modeDays = { '2026-12-10': 'Sick', '2026-12-11': 'Sick' } as const;
    const [r] = planAlarms(snap([alarm({ ping: 'medicine', label: 'Vitamin D', timeMin: 9 * 60 })], { habits: { ...habitsEmpty(), habits: [habit()] }, today: { ...todayEmpty(), modeDays } }), NOW);
    expect(r.kind).toBe('medicine');
    const days = expand(r, NOW, 3, { tz: 'UTC' }).map((o) => new Date(o.at).toISOString().slice(0, 10));
    expect(days).toEqual(expect.arrayContaining(['2026-12-10', '2026-12-11']));
  });
});

describe('Modes across New Year', () => {
  it('TODAY-Modes-11 a Sick span from 31 December reaches 1 January, a span that ended on 31 December does not', () => {
    useTestClock('2026-12-31T09:00');
    setMode('Sick', { end: 'Tomorrow night' });
    expect(useToday.getState().modeDays['2027-01-01']).toBe('Sick');
    expect(useToday.getState().modeDays['2027-01-02']).toBeUndefined();

    useToday.setState(todayEmpty());
    setMode('Sick', { end: 'Tonight' });
    expect(useToday.getState().modeDays['2026-12-31']).toBe('Sick');
    expect(useToday.getState().modeDays['2027-01-01']).toBeUndefined();
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});
