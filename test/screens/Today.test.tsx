import * as router from 'expo-router';

import Alarms from '@/app/Alarms';
import AlarmEdit from '@/app/AlarmEdit';
import Brief from '@/app/Brief';
import Celebrate from '@/app/Celebrate';
import HabitAdd from '@/app/HabitAdd';
import Main from '@/app/index';
import Modes from '@/app/Modes';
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
  const Animated = { ScrollView: require('react-native').ScrollView, View, Text, createAnimatedComponent: <C,>(c: C): C => c };
  return {
    ...require('../reanimated-stub'),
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
  it('TODAY-Main-01 a fresh install shows the first day (First artboard), Add a habit, and no streak above 0', async () => {
    await renderScreen(<Main />);
    expect(screen.getByText('Start with one habit. Just one.')).toBeTruthy();
    expect(screen.getByText('Add a habit')).toBeTruthy();
    expect(screen.getByLabelText('Streak, 0 days, not lit')).toBeTruthy();
    expect(screen.queryByText('Rest day. Nothing planned.')).toBeNull();
  });
  it('TODAY-Main-03 the counter reads done of planned and the chip says lit', async () => {
    const ids = ['A', 'B', 'C', 'D', 'E'].map((n, i) => addHabit(n, 360 + i * 30));
    useHabits.setState({ target: 3 });
    ids.slice(0, 3).forEach((id) => useHabits.getState().tick(id, '2026-12-10', true));
    await renderScreen(<Main />);
    expect(screen.getByLabelText('3 of 5 done, open routine')).toBeTruthy();
    expect(screen.getByLabelText('Streak, 1 day, lit')).toBeTruthy();
  });
  it('TODAY-Main-09 a mode that pauses every habit says so and the chip keeps its number', async () => {
    useHabits.getState().add({ name: 'Gym', short: 'Gym', time: 420, days: EVERY, pauseIn: ['Sick', 'Holiday'], counts: true, icon: 'Sun' });
    useToday.getState().setMode('Sick');
    await renderScreen(<Main />);
    expect(screen.getByText('Sick day. Habits are paused.')).toBeTruthy();
    expect(screen.getByLabelText(/^Streak, 0 days/)).toBeTruthy();
  });
  it('Holiday reads "Holiday. Habits are paused.", never "Holiday day"', async () => {
    useHabits.getState().add({ name: 'Office', short: 'Office', time: 600, days: EVERY, pauseIn: ['Holiday'], counts: true, icon: 'Sun' });
    useToday.getState().setMode('Holiday');
    await renderScreen(<Main />);
    expect(screen.getByText('Holiday. Habits are paused.')).toBeTruthy();
  });
  it('TODAY-Main-17 the day mode chip is at least 44 high', async () => {
    addHabit('Gym', 420);
    await renderScreen(<Main />);
    const chip = screen.getByLabelText('Day mode, Normal day');
    expect(chip.props.style.minHeight).toBeGreaterThanOrEqual(44);
    expect(chip.props.style.minWidth).toBeGreaterThanOrEqual(44);
  });
  it('TODAY-Main-04 rows are sorted by time', async () => {
    addHabit('Office', 600); addHabit('Wake', 360); addHabit('Gym', 420);
    await renderScreen(<Main />);
    const names = screen.getAllByRole('checkbox').map((n) => String(n.props.accessibilityLabel).replace(/^(Un)?[Tt]ick /, '').split(',')[0]);
    // Once along the sky, once down the road.
    expect(names).toEqual(['Wake', 'Gym', 'Office', 'Wake', 'Gym', 'Office']);
  });
  it('TODAY-Main-06 tapping twice ticks and unticks, TODAY-Main-13 the target line shows', async () => {
    addHabit('A', 360); addHabit('B', 400); addHabit('C', 420); addHabit('D', 440);
    useHabits.setState({ target: 3 });
    await renderScreen(<Main />);
    expect(screen.getByText('Tick 3 and the flame lights.')).toBeTruthy();
    const row = () => screen.getAllByRole('checkbox')[0];
    await fireEvent.press(row());
    expect(row().props.accessibilityState.checked).toBe(true);
    await fireEvent.press(row());
    expect(row().props.accessibilityState.checked).toBe(false);
  });
});

describe('Streak', () => {
  it('TODAY-Streak-29 no habits shows the empty state and a button', async () => {
    await renderScreen(<Streak />);
    expect(screen.getByText('Add a habit to start a streak.')).toBeTruthy();
    expect(screen.getByText('Add a habit')).toBeTruthy();
  });
});

describe('Celebrate', () => {
  it('a celebration id that is gone says so', async () => {
    params({ cid: 'nope' });
    await renderScreen(<Celebrate />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });
  it('TODAY-Celebrate-01 a number in the link alone celebrates nothing', async () => {
    addHabit('Gym', 420);
    params({ n: '30' });
    await renderScreen(<Celebrate />);
    expect(screen.queryByText('30')).toBeNull();
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });
  it('TODAY-Celebrate-02 TODAY-Celebrate-03 a queued habit milestone shows its number and "Pooja, 7 day streak"', async () => {
    const id = useHabits.getState().add({ name: 'Paath pooja', short: 'Pooja', time: 400, days: EVERY, pauseIn: [], counts: true, icon: 'Lotus' });
    const c = useHabits.getState().queueCelebration(id, '2026-12-04', 7);
    params({ cid: c.id });
    await renderScreen(<Celebrate />);
    expect(screen.getByLabelText('Pooja, 7 day streak')).toBeTruthy();
    expect(screen.getByText('Pooja, 7 day streak')).toBeTruthy();
    expect(screen.getByText('One week straight. You ate.')).toBeTruthy();
    expect(useHabits.getState().celebrations[0].shownAt).not.toBeNull();
  });
  it('TODAY-Celebrate-05 a celebration already shown does not show again', async () => {
    const c = useHabits.getState().queueCelebration('main', '2026-12-04', 7);
    useHabits.getState().markCelebrated(c.id);
    params({ cid: c.id });
    await renderScreen(<Celebrate />);
    expect(screen.queryByText('Keep it lit')).toBeNull();
  });
});

describe('Modes', () => {
  it('TODAY-Modes-04 choosing Sick for a week asks "Pause 3 habits for a week?" then saves', async () => {
    for (const n of ['A', 'B', 'C']) useHabits.getState().add({ name: n, short: n, time: 400, days: EVERY, pauseIn: ['Sick'], counts: true, icon: 'Sun' });
    useToday.getState().setModeEnd('In a week');
    await renderScreen(<Modes />);
    await fireEvent.press(screen.getByText('Sick'));
    expect(screen.getByText('Pause 3 habits for a week?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Pause'));
    expect(useToday.getState().mode).toBe('Sick');
    expect(useToday.getState().modeDays['2026-12-16']).toBe('Sick');
  });
  it('TODAY-Modes-05 choosing Normal needs no confirm', async () => {
    useToday.getState().setMode('Travel');
    await renderScreen(<Modes />);
    await fireEvent.press(screen.getByText('Normal'));
    expect(useToday.getState().mode).toBe('Normal');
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
  it('TODAY-HabitAdd-02 the name has no length limit', async () => {
    await renderScreen(<HabitAdd />);
    await fireEvent.changeText(screen.getByLabelText('Habit'), 'x'.repeat(50));
    expect(screen.getByLabelText('Habit').props.value).toHaveLength(50);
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
    expect(screen.getByText('No tasks yet.')).toBeTruthy();
    expect(screen.getByText('Add a task')).toBeTruthy();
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

describe('Reminders', () => {
  it('TODAY-Tasks-09 Wake-up calls counts alarms that are on', async () => {
    useAlarms.setState({ alarms: [create({ ...newAlarm({ label: 'A' }) } as never), create({ ...newAlarm({ label: 'B' }) } as never), create({ ...newAlarm({ label: 'C', on: false }) } as never)] as never });
    await renderScreen(<Tasks />);
    expect(screen.getByText('2 on')).toBeTruthy();
  });
  it('TODAY-Tasks-02 tapping a row opens it, even one from Squad', async () => {
    const id = useTasks.getState().saveReminder({ title: 'Call Asha', from: '', trigger: 'Time', date: '2026-12-10', time: 1140, place: '', person: '', repeat: 'Never', nudge: 'None', style: 'Notification', snooze: '10 min', list: 'Home', note: '', source: 'squad' });
    await renderScreen(<Tasks />);
    await fireEvent.press(screen.getByLabelText('Open Call Asha'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ params: { id } }));
    expect(useTasks.getState().reminders[0].doneOn).toBeUndefined();
  });
  it('the note promises only what exists', async () => {
    await renderScreen(<Tasks />);
    expect(screen.getByText('Reminders from tasks and people show up here.')).toBeTruthy();
    expect(screen.queryByText(/land here by themselves/)).toBeNull();
  });
});

describe('Alarms', () => {
  it('rows follow the artboard: time on top, label, days and style below; off alarms last', async () => {
    useAlarms.setState({ alarms: [create({ ...newAlarm({ label: 'Gym', timeMin: 300, on: false }) } as never), create({ ...newAlarm({ label: 'Wake up', timeMin: 360 }) } as never)] as never });
    await renderScreen(<Alarms />);
    // Once on the next alarm card, once on its row.
    expect(screen.getAllByText('6:00 am')).toHaveLength(2);
    expect(screen.getByText('Wake up. Every day. Notification')).toBeTruthy();
    expect(screen.getAllByRole('switch').map((n) => n.props.accessibilityLabel)).toEqual(['Wake up alarm', 'Gym alarm']);
  });
  it('Q-A9 opened from Reminders, the back label says Reminders', async () => {
    params({ from: 'Tasks' });
    await renderScreen(<Alarms />);
    expect(screen.getByText('Reminders')).toBeTruthy();
  });
  it('TODAY-Alarms-01 empty copy', async () => {
    await renderScreen(<Alarms />);
    expect(screen.getByText('No alarms yet.')).toBeTruthy();
    expect(screen.getByText('Add an alarm')).toBeTruthy();
  });
  it('TODAY-Alarms-02 sorted by time', async () => {
    useAlarms.setState({ alarms: [create({ ...newAlarm({ label: 'Late', timeMin: 480 }) } as never), create({ ...newAlarm({ label: 'Off', timeMin: 300, on: false }) } as never), create({ ...newAlarm({ label: 'Early', timeMin: 360 }) } as never)] as never });
    await renderScreen(<Alarms />);
    const labels = screen.getAllByRole('switch').map((n) => n.props.accessibilityLabel);
    expect(labels).toEqual(['Early alarm', 'Late alarm', 'Off alarm']);
  });
  it('TODAY-AlarmEdit-02 all days off blocks Save', async () => {
    await renderScreen(<AlarmEdit />);
    for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) await fireEvent.press(screen.getByLabelText(d));
    expect(screen.getByText('Pick at least one day')).toBeTruthy();
  });
  it('TODAY-AlarmEdit-01 new alarm defaults: Notification, snooze Off, and saving keeps them', async () => {
    await renderScreen(<AlarmEdit />);
    await fireEvent.changeText(screen.getByLabelText('Alarm'), 'Wake');
    await fireEvent.press(screen.getByText('Save'));
    const a = useAlarms.getState().alarms[0];
    expect(a).toMatchObject({ label: 'Wake', style: 'Notification', snooze: { times: 0 }, sound: 'default', vibrate: true, ringUntilTicked: false });
  });
  it('TODAY-AlarmEdit-07 a habit alarm label can be edited; the habit name stays', async () => {
    const hid = addHabit('Gym', 420);
    params({ habit: hid });
    await renderScreen(<AlarmEdit />);
    await fireEvent.changeText(screen.getByLabelText('Alarm'), 'Gym bag');
    await fireEvent.press(screen.getByText('Save'));
    expect(useAlarms.getState().alarms[0]).toMatchObject({ label: 'Gym bag', habitId: hid, timeMin: 420 });
    expect(useHabits.getState().habits[0].name).toBe('Gym');
  });
  it('TODAY-AlarmEdit-40 an alarm added from a 7:00 am habit starts at 7:00 am, the habit\'s own time', async () => {
    const hid = addHabit('Gym', 420);
    params({ habit: hid });
    await renderScreen(<AlarmEdit />);
    expect(screen.getByLabelText(/^Time, 7:00/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(useAlarms.getState().alarms[0]!.timeMin).toBe(420);
  });
  it('TODAY-AlarmEdit-05 an interval ending before it starts cannot save, TODAY-AlarmEdit-06 the gap stays at 30', async () => {
    const a = create({ ...newAlarm({ label: 'Water', kind: 'interval', timeMin: 600, endMin: 540, gapMin: 30, ping: 'water' }) } as never) as never as { id: string };
    useAlarms.setState({ alarms: [a] as never });
    params({ id: a.id });
    await renderScreen(<AlarmEdit />);
    expect(screen.getByText('End must be after start.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('15 minutes earlier'));
    expect(screen.getByText('30 min')).toBeTruthy();
  });
});
