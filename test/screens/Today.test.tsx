import * as router from 'expo-router';

import Alarms from '@/app/Alarms';
import AlarmEdit from '@/app/AlarmEdit';
import Brief from '@/app/Brief';
import Celebrate from '@/app/Celebrate';
import HabitAdd from '@/app/HabitAdd';
import Main from '@/app/index';
import Streak from '@/app/Streak';
import Tasks from '@/app/Tasks';
import Todo from '@/app/Todo';
import { useAlarms, newAlarm } from '@/features/alarms/store';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useTasks, empty as tasksEmpty } from '@/features/tasks/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { create } from '@/lib/record';
import { useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen } from '../render';

jest.mock('react-native-reanimated', () => {
  const { View, Text } = require('react-native');
  const Animated = { View, Text, createAnimatedComponent: <C,>(c: C): C => c };
  return {
    __esModule: true, default: Animated, Easing: { inOut: () => 0, quad: 0 }, useReducedMotion: () => false,
    useSharedValue: <T,>(value: T) => ({ value }), useAnimatedStyle: () => ({}), withTiming: <T,>(v: T) => v, withRepeat: <T,>(v: T) => v,
  };
});

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const EVERY = [true, true, true, true, true, true, true];

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useTasks.setState(tasksEmpty());
  useToday.setState(todayEmpty());
  useAlarms.setState({ alarms: [], legacyWish: null });
  params({});
  (router.router.push as jest.Mock).mockClear();
});

const addHabit = (name: string, time: number) => useHabits.getState().add({ name, short: name.slice(0, 8), time, days: EVERY, pauseIn: [], counts: true, icon: 'Sun' });

describe('Main', () => {
  it('TODAY-Main-01 a fresh install shows the empty state and Add a habit', async () => {
    await renderScreen(<Main />);
    expect(screen.getByText('No habits yet. Add your first one.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add a habit'));
    expect(router.router.push).toHaveBeenCalled();
  });
  it('TODAY-Main-04 rows are sorted by time', async () => {
    addHabit('Office', 600); addHabit('Wake', 360); addHabit('Gym', 420);
    await renderScreen(<Main />);
    const names = screen.getAllByRole('checkbox').map((n) => String(n.props.accessibilityLabel).split(',')[0]);
    expect(names).toEqual(['Wake', 'Gym', 'Office']);
  });
  it('TODAY-Main-06 tapping twice ticks and unticks, TODAY-Main-13 the target line shows', async () => {
    addHabit('A', 360); addHabit('B', 400); addHabit('C', 420); addHabit('D', 440);
    useHabits.setState({ target: 3 });
    await renderScreen(<Main />);
    expect(screen.getByText('3 lights your flame')).toBeTruthy();
    const row = () => screen.getAllByRole('checkbox')[0];
    await fireEvent.press(row());
    expect(row().props.accessibilityState.checked).toBe(true);
    await fireEvent.press(row());
    expect(row().props.accessibilityState.checked).toBe(false);
  });
});

describe('Streak', () => {
  it('TODAY-Streak-01 no habits shows the empty state', async () => {
    await renderScreen(<Streak />);
    expect(screen.getByText('No habits yet. Add your first one.')).toBeTruthy();
  });
});

describe('Celebrate', () => {
  it('TODAY-Celebrate-09 a celebration id that is gone says so', async () => {
    params({ cid: 'nope' });
    await renderScreen(<Celebrate />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });
});

describe('Brief', () => {
  it('TODAY-Brief-25 opens on Morning before 15:00', async () => {
    addHabit('Gym', 600);
    await renderScreen(<Brief />);
    expect(screen.getByText('Gym at 10:00.')).toBeTruthy();
  });
  it('TODAY-Brief-26 part=night wins at 09:00', async () => {
    addHabit('Gym', 600);
    params({ part: 'night' });
    await renderScreen(<Brief />);
    expect(screen.getByText('Log off')).toBeTruthy();
  });
  it('TODAY-Brief-27 Log off twice writes one log', async () => {
    addHabit('Gym', 600);
    params({ part: 'night' });
    await renderScreen(<Brief />);
    await fireEvent.press(screen.getByText('Log off'));
    await fireEvent.press(screen.getByText('Log off'));
    expect(useToday.getState().briefLogs.filter((l) => l.part === 'night')).toHaveLength(1);
  });
  it('TODAY-Brief-28 tapping a habit line ticks it', async () => {
    const id = addHabit('Gym', 600);
    await renderScreen(<Brief />);
    await fireEvent.press(screen.getByLabelText('Gym at 10:00.'));
    expect(useHabits.getState().ticks.some((t) => t.habitId === id)).toBe(true);
  });
});

describe('HabitAdd', () => {
  it('TODAY-HabitAdd-02 the name is capped at 40 characters', async () => {
    await renderScreen(<HabitAdd />);
    await fireEvent.changeText(screen.getByLabelText('Habit'), 'x'.repeat(50));
    expect(screen.getByLabelText('Habit').props.value).toHaveLength(40);
  });
  it('TODAY-HabitAdd-04 a duplicate name warns', async () => {
    addHabit('Gym', 420);
    await renderScreen(<HabitAdd />);
    await fireEvent.changeText(screen.getByLabelText('Habit'), 'gym');
    expect(screen.getByText('You already have a habit called gym.')).toBeTruthy();
  });
  it('TODAY-HabitAdd-14 no counting habit warns', async () => {
    await renderScreen(<HabitAdd />);
    await fireEvent.press(screen.getByText('Counts toward day streak'));
    expect(screen.getByText('No habit counts. Your flame stays gray.')).toBeTruthy();
  });
});

describe('Todo and Tasks', () => {
  it('TODAY-Todo-01 empty copy', async () => {
    await renderScreen(<Todo />);
    expect(screen.getByText('No tasks yet. Tap + to add one.')).toBeTruthy();
  });
  it('TODAY-Todo-03 the circle ticks and TODAY-Todo-06 late shows', async () => {
    const id = useTasks.getState().addTodo({ title: 'Pay rent', due: '2026-12-07' });
    await renderScreen(<Todo />);
    expect(screen.getByText('Late, 3d')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Pay rent, not done'));
    expect(useTasks.getState().todos.find((t) => t.id === id)!.doneAt).not.toBeNull();
  });
  it('TODAY-Tasks-01 empty copy', async () => {
    await renderScreen(<Tasks />);
    expect(screen.getByText('Nothing due. Tap + to add one.')).toBeTruthy();
  });
  it('TODAY-Tasks-07 Late group', async () => {
    useTasks.getState().saveReminder({ title: 'Call bank', from: '', trigger: 'Time', date: '2026-12-09', time: 540, place: '', person: '', repeat: 'Never', nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '' });
    await renderScreen(<Tasks />);
    expect(screen.getByText('Late')).toBeTruthy();
    expect(screen.getByText('Late, 1d')).toBeTruthy();
  });
});

describe('Alarms', () => {
  it('TODAY-Alarms-01 empty copy', async () => {
    await renderScreen(<Alarms />);
    expect(screen.getByText('No alarms yet. Add one with +.')).toBeTruthy();
  });
  it('TODAY-Alarms-02 sorted by time', async () => {
    useAlarms.setState({ alarms: [create({ ...newAlarm({ label: 'Late', timeMin: 480 }) } as never), create({ ...newAlarm({ label: 'Early', timeMin: 360 }) } as never)] as never });
    await renderScreen(<Alarms />);
    const labels = screen.getAllByRole('switch').map((n) => n.props.accessibilityLabel);
    expect(labels).toEqual(['Early alarm', 'Late alarm']);
  });
  it('TODAY-AlarmEdit-02 all days off blocks Save', async () => {
    await renderScreen(<AlarmEdit />);
    for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) await fireEvent.press(screen.getByLabelText(d));
    expect(screen.getByText('Pick at least one day')).toBeTruthy();
  });
  it('TODAY-AlarmEdit-01 new alarm defaults', async () => {
    await renderScreen(<AlarmEdit />);
    expect(screen.getByText('Snooze')).toBeTruthy();
    expect(screen.getAllByText('Off').length).toBeGreaterThan(0);
  });
});
