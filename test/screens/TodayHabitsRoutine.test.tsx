import '@/features';
import * as router from 'expo-router';
import { AccessibilityInfo } from 'react-native';

import First from '@/app/First';
import Routine from '@/app/Routine';
import { useAlarms } from '@/features/alarms/store';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

jest.mock('react-native-reanimated', () => {
  const { View, Text } = require('react-native');
  const Animated = { ScrollView: require('react-native').ScrollView, View, Text, createAnimatedComponent: <C,>(c: C): C => c };
  return {
    ...require('../reanimated-stub'),
    __esModule: true, default: Animated, Easing: { inOut: () => 0, quad: 0 }, useReducedMotion: () => false,
    useSharedValue: <T,>(value: T) => ({ value }), useAnimatedStyle: () => ({}), withTiming: <T,>(v: T) => v, withRepeat: <T,>(v: T) => v,
  };
});

const EVERY = [true, true, true, true, true, true, true];
const add = (name: string, time: number, pauseIn: ('Sick' | 'Travel')[] = []) =>
  useHabits.getState().add({ name, short: name.slice(0, 8), time, days: EVERY, pauseIn, counts: true, icon: 'Sun' });

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
  (router.router.push as jest.Mock).mockClear();
});

describe('Routine', () => {
  it('TODAY-Routine-01 with no habits it says so and offers to add the first one', async () => {
    await renderScreen(<Routine />);
    expect(screen.getByText('No habits yet. Add your first one.')).toBeTruthy();
    expect(screen.getByText('0 habits')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add a habit'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/HabitAdd' }));
  });

  // The starter suggestions moved to the first day on Today (First artboard): two starters, not chips.
  it('TODAY-Routine-02 a starter from the first day creates its habits and no alarm', async () => {
    await renderScreen(<First />);
    await fireEvent.press(screen.getByText('My morning'));
    await fireEvent.press(screen.getByText('Add them'));
    await waitFor(() => expect(useHabits.getState().habits.map((h) => h.name)).toEqual(['Wake up', 'Gym', 'Read']));
    expect(useAlarms.getState().alarms.filter((a) => a.deletedAt === null)).toHaveLength(0);
  });

  it('TODAY-Routine-03 one habit reads "1 habit" in the header', async () => {
    add('Gym', 420);
    await renderScreen(<Routine />);
    expect(screen.getByText('1 habit')).toBeTruthy();
  });

  it('TODAY-Routine-05 a screen reader can move a row down and hears where it went', async () => {
    add('Wake', 360); add('Gym', 420); add('Read', 1290);
    const say = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByText('Reorder'));
    const row = screen.getByLabelText(/^Wake, /);
    await fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
    expect(useHabits.getState().habits.map((h) => h.name)).toEqual(['Gym', 'Wake', 'Read']);
    expect(say).toHaveBeenCalledWith('Wake moved to 2 of 3.');
    // The first row cannot move up.
    await fireEvent(screen.getByLabelText(/^Gym, /), 'accessibilityAction', { nativeEvent: { actionName: 'moveUp' } });
    expect(useHabits.getState().habits.map((h) => h.name)).toEqual(['Gym', 'Wake', 'Read']);
    say.mockRestore();
  });

  it('TODAY-Routine-06 a habit paused by today\'s mode says "Paused today"', async () => {
    add('Gym', 420, ['Sick']);
    add('Read', 1290);
    useToday.getState().setMode('Sick');
    await renderScreen(<Routine />);
    expect(screen.getByText('Not today')).toBeTruthy();
    expect(screen.getByText('Paused today by Sick mode')).toBeTruthy();
    expect(screen.getAllByText('Paused today by Sick mode')).toHaveLength(1);
    await fireEvent.press(screen.getByText('Reorder'));
    expect(screen.getByLabelText(/^Gym, .*Paused today/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Read, .*Paused today/)).toBeNull();
  });

  it('TODAY-Routine-07 an archived habit sits under Archived and tapping it brings it back', async () => {
    const id = add('Gym', 420);
    add('Read', 1290);
    useHabits.getState().archive(id);
    await renderScreen(<Routine />);
    expect(screen.getByText('Archived')).toBeTruthy();
    expect(screen.getByText('1 habit')).toBeTruthy();
    expect(screen.getByText('Streak kept. Not scheduled.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Restore'));
    expect(useHabits.getState().habits.map((h) => h.name).sort()).toEqual(['Gym', 'Read']);
    expect(screen.queryByText('Archived')).toBeNull();
    expect(screen.getByText('2 habits')).toBeTruthy();
  });
});
