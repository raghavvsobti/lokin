import '@/features';
import * as router from 'expo-router';

import HabitAdd from '@/app/HabitAdd';
import { makeHabit, tickOn } from '@/features/habits/__tests__/helpers';
import { useAlarms } from '@/features/alarms/store';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { setStatus, resetStatus } from '@/lib/notify/permissions';
import { registry } from '@/lib/registry';
import { addDays } from '@/lib/time';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { queuePicked, pickerCalls, wallDate } from '../mocks';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const live = <T extends { deletedAt: unknown }>(l: T[]) => l.filter((x) => x.deletedAt === null);

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  resetStatus();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
  useAlarms.setState({ alarms: [], legacyWish: null });
  params({});
  (router.router.back as jest.Mock).mockClear();
  (router.router.replace as jest.Mock).mockClear();
});

const type = (name: string) => fireEvent.changeText(screen.getByLabelText('Habit'), name);
const save = () => fireEvent.press(screen.getByText('Save'));

describe('HabitAdd', () => {
  it('TODAY-HabitAdd-01 with an empty name Save does nothing', async () => {
    await renderScreen(<HabitAdd />);
    await save();
    expect(useHabits.getState().habits).toHaveLength(0);
    expect(router.router.back).not.toHaveBeenCalled();
    await type('   ');
    await save();
    expect(useHabits.getState().habits).toHaveLength(0);
    await type('Gym');
    await save();
    expect(useHabits.getState().habits.map((h) => h.name)).toEqual(['Gym']);
  });

  it('TODAY-HabitAdd-03 with every day off Save does nothing and the card says why', async () => {
    await renderScreen(<HabitAdd />);
    await type('Gym');
    for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) await fireEvent.press(screen.getByLabelText(d));
    expect(screen.getByText('Pick at least one day.')).toBeTruthy();
    await save();
    expect(useHabits.getState().habits).toHaveLength(0);
    await fireEvent.press(screen.getByLabelText('Mon'));
    await save();
    expect(useHabits.getState().habits[0].days).toEqual([true, false, false, false, false, false, false]);
  });

  it('TODAY-HabitAdd-05 tapping Time opens the system time picker and the picked 6:50 is used', async () => {
    await renderScreen(<HabitAdd />);
    queuePicked(wallDate(2026, 12, 10, 410));
    await fireEvent.press(screen.getByLabelText(/^Starts, /));
    expect(pickerCalls()[0]).toMatchObject({ mode: 'time', minuteInterval: 5 });
    await waitFor(() => expect(screen.getByLabelText('Starts, 6:50 am')).toBeTruthy());
    await type('Gym');
    await save();
    expect(useHabits.getState().habits[0].time).toBe(410);
  });

  it('TODAY-HabitAdd-06 at 6:50 the plus button moves the time to 6:55', async () => {
    await renderScreen(<HabitAdd />);
    queuePicked(wallDate(2026, 12, 10, 410));
    await fireEvent.press(screen.getByLabelText(/^Starts, /));
    await waitFor(() => expect(screen.getByLabelText('Starts, 6:50 am')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('5 minutes later'));
    expect(screen.getByLabelText('Starts, 6:55 am')).toBeTruthy();
    expect(screen.getAllByText('6:55 am').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByLabelText('5 minutes earlier'));
    expect(screen.getByLabelText('Starts, 6:50 am')).toBeTruthy();
  });

  it('TODAY-HabitAdd-07 "10 min before" saves the habit and an alarm 10 minutes earlier on the same days', async () => {
    await renderScreen(<HabitAdd />);
    await type('Gym');
    queuePicked(wallDate(2026, 12, 10, 410));
    await fireEvent.press(screen.getByLabelText(/^Starts, /));
    await waitFor(() => expect(screen.getByLabelText('Starts, 6:50 am')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Sat'));
    await fireEvent.press(screen.getByLabelText('Sun'));
    await fireEvent.press(screen.getByText('Alarm'));
    await fireEvent.press(screen.getByText('10 min before'));
    await save();
    await waitFor(() => expect(live(useAlarms.getState().alarms)).toHaveLength(1));
    const h = useHabits.getState().habits[0];
    expect(h.time).toBe(410);
    expect(live(useAlarms.getState().alarms)[0]).toMatchObject({ habitId: h.id, timeMin: 400, days: [true, true, true, true, true, false, false], label: 'Gym' });
  });

  it('TODAY-HabitAdd-08 "No alarm" saves the habit and creates no alarm', async () => {
    await renderScreen(<HabitAdd />);
    await type('Gym');
    expect(screen.getByText('No alarm')).toBeTruthy();
    await save();
    expect(useHabits.getState().habits).toHaveLength(1);
    expect(useAlarms.getState().alarms).toHaveLength(0);
  });

  it('TODAY-HabitAdd-09 without notification access the habit still saves, the alarm is made and the user is told', async () => {
    setStatus({ permission: 'denied' });
    await renderScreen(<><HabitAdd /><ToastHost /></>);
    await type('Gym');
    await fireEvent.press(screen.getByText('Alarm'));
    await fireEvent.press(screen.getByText('At start'));
    expect(screen.getByText('Alarm needs notification access.')).toBeTruthy();
    await save();
    await waitFor(() => expect(screen.getByText('Habit saved. Alarm needs notification access.')).toBeTruthy());
    expect(useHabits.getState().habits.map((h) => h.name)).toEqual(['Gym']);
    expect(live(useAlarms.getState().alarms)).toHaveLength(1);
  });

  it('TODAY-HabitAdd-11 Delete asks first, says how many days of history stay, and Cancel keeps the habit', async () => {
    const h = makeHabit({ id: 'h1', name: 'Gym', short: 'Gym' });
    useHabits.setState({ habits: [h], ticks: [0, -1, -2].map((o) => tickOn('h1', addDays('2026-12-10', o))) });
    params({ id: 'h1' });
    await renderScreen(<HabitAdd />);
    await fireEvent.press(screen.getByText('Delete habit'));
    expect(screen.getByText('Delete Gym?')).toBeTruthy();
    expect(screen.getByText(/Its 3 days of history stay in your streak/)).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Cancel').at(-1)!);
    expect(screen.queryByText('Delete Gym?')).toBeNull();
    expect(useHabits.getState().habits).toHaveLength(1);
    expect(useHabits.getState().archived).toHaveLength(0);
    await fireEvent.press(screen.getByText('Delete habit'));
    await fireEvent.press(screen.getByText('Delete'));
    expect(useHabits.getState().habits).toHaveLength(0);
    expect(useHabits.getState().archived.map((a) => a.name)).toEqual(['Gym']);
    expect(useHabits.getState().ticks).toHaveLength(3);
  });

  it('TODAY-HabitAdd-13 Cancel on a changed form asks "Discard changes?", on an untouched form it just leaves', async () => {
    await renderScreen(<HabitAdd />);
    await fireEvent.press(screen.getByText('Cancel'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect(router.router.back).toHaveBeenCalledTimes(1);
    await type('Gym');
    await fireEvent.press(screen.getByText('Cancel'));
    expect(screen.getByText('Discard changes?')).toBeTruthy();
    expect(router.router.back).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Keep editing'));
    expect(screen.queryByText('Discard changes?')).toBeNull();
    expect(screen.getByLabelText('Habit').props.value).toBe('Gym');
    await fireEvent.press(screen.getByText('Cancel'));
    await fireEvent.press(screen.getByText('Discard'));
    expect(router.router.back).toHaveBeenCalledTimes(2);
    expect(useHabits.getState().habits).toHaveLength(0);
  });

  it('TODAY-HabitAdd-15 typing 9 characters in Short name keeps all 9', async () => {
    await renderScreen(<HabitAdd />);
    await fireEvent.changeText(screen.getByLabelText('Short name'), 'abcdefghi');
    expect(screen.getByLabelText('Short name').props.value).toBe('abcdefghi');
    await type('Gym');
    await save();
    expect(useHabits.getState().habits[0].short).toBe('abcdefghi');
  });
});

describe('HabitAdd, Save with something missing', () => {
  const haptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
  it('TODAY-HabitAdd-40 no days: Save buzzes, saves nothing and turns the day line red', async () => {
    await renderScreen(<HabitAdd />);
    await type('Gym');
    for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) await fireEvent.press(screen.getByLabelText(d));
    expect(screen.getByText('Pick at least one day.').props.style).not.toEqual(expect.arrayContaining([expect.objectContaining({ color: '#b3261e' })]));
    haptics().notificationAsync.mockClear();
    await save();
    expect(useHabits.getState().habits).toHaveLength(0);
    expect(haptics().notificationAsync).toHaveBeenCalledTimes(1);
    const flat = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
    expect(flat(screen.getByText('Pick at least one day.').props.style).color).toBe('#b3261e');
    expect(screen.queryByText('Name it first.')).toBeNull();
  });
  it('TODAY-HabitAdd-41 no name: Save buzzes and says Name it first', async () => {
    await renderScreen(<HabitAdd />);
    await save();
    expect(useHabits.getState().habits).toHaveLength(0);
    expect(screen.getByText('Name it first.')).toBeTruthy();
    await type('Gym');
    expect(screen.queryByText('Name it first.')).toBeNull();
  });
});
