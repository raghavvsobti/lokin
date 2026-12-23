import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, StyleSheet } from 'react-native';
import { renderHook } from '@testing-library/react-native';
import * as router from 'expo-router';

import Main from '@/app/index';
import { bootHabits } from '@/features/habits/boot';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { useWater, empty as waterEmpty } from '@/features/water/store';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { storage } from '@/lib/storage';
import { clock, useDayKey } from '@/lib/time';
import { ToastHost } from '@/ui';
import { advance, useTestClock } from '../clock';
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

const EVERY = [true, true, true, true, true, true, true];
const DAY = 24 * 60 * 60 * 1000;
const addHabit = (name: string, time: number, days: boolean[] = EVERY) =>
  useHabits.getState().add({ name, short: name.slice(0, 8), time, days, pauseIn: [], counts: true, icon: 'Sun' });

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  // The Card top. The Sky top has its own file, TodaySky.test.tsx.
  useSettings.setState({ homeTop: 'card' });
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
  useWater.setState(waterEmpty());
});

describe('Main', () => {
  it('TODAY-Main-05 a very long name wraps, the card can grow and the time is never cut', async () => {
    const long = 'Read the whole of the long book that I keep putting off every single evening, page by page';
    addHabit(long, 420);
    await renderScreen(<Main />);
    const card = screen.getByLabelText(new RegExp(`^${long}, `));
    const style = StyleSheet.flatten(typeof card.props.style === 'function' ? card.props.style({ pressed: false }) : card.props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(54);
    expect(style.height).toBeUndefined();
    expect(screen.getByText(long).props.numberOfLines).toBeUndefined();
    const time = screen.getByText(/^7:00 to 7:30 am/);
    expect(time.props.numberOfLines).toBeUndefined();
  });

  it('TODAY-Main-07 Undo in the snackbar ticks the habit again and the flame is lit', async () => {
    const id = addHabit('Gym', 420);
    useHabits.setState({ target: 1 });
    await renderScreen(<><Main /><ToastHost /></>);
    const row = () => screen.getAllByRole('checkbox')[0];
    await fireEvent.press(row());
    expect(screen.getByLabelText('Streak, 1 day, lit')).toBeTruthy();
    await fireEvent.press(row());
    expect(screen.getByLabelText('Streak, 0 days, not lit')).toBeTruthy();
    expect(screen.getByText('Flame unlit.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(useHabits.getState().ticks.filter((t) => t.habitId === id && t.deletedAt === null)).toHaveLength(1);
    expect(row().props.accessibilityState.checked).toBe(true);
    expect(screen.getByLabelText('Streak, 1 day, lit')).toBeTruthy();
  });

  it('TODAY-Main-10 at midnight the day key moves on and settle runs once', async () => {
    useTestClock('2026-12-10T23:59:59');
    const settle = jest.fn();
    useHabits.setState({ settle });
    await bootHabits();
    expect(settle).toHaveBeenCalledTimes(1);
    const hook = await renderHook(() => useDayKey());
    expect(hook.result.current).toBe('2026-12-10');
    settle.mockClear();
    await act(async () => { advance(2000); });
    expect(hook.result.current).toBe('2026-12-11');
    expect(settle).toHaveBeenCalledTimes(1);
  });

  it('TODAY-Main-11 across the March clock change in Berlin the day changes once, at local midnight', async () => {
    useTestClock('2027-03-27T22:30', 'Europe/Berlin');
    const hook = await renderHook(() => useDayKey());
    expect(hook.result.current).toBe('2027-03-27');
    const seen: string[] = [hook.result.current];
    for (let i = 0; i < 6; i++) {
      await act(async () => { advance(30 * 60 * 1000); });
      if (hook.result.current !== seen[seen.length - 1]) seen.push(hook.result.current);
    }
    // 22:30 + 3h of wall time is 01:30 on the 28th. Nothing changes at 02:00 when the clocks jump.
    expect(seen).toEqual(['2027-03-27', '2027-03-28']);
    for (let i = 0; i < 8; i++) {
      await act(async () => { advance(30 * 60 * 1000); });
      if (hook.result.current !== seen[seen.length - 1]) seen.push(hook.result.current);
    }
    expect(seen).toEqual(['2027-03-27', '2027-03-28']);
    await act(async () => { advance(24 * 60 * 60 * 1000); });
    expect(hook.result.current).toBe('2027-03-29');
  });

  it('TODAY-Main-12 coming back to the app two days later shows that day\'s habits, date and counts', async () => {
    const handlers: ((s: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => { handlers.push(fn); return { remove: () => undefined }; }) as never);
    // 10 December 2026 is a Thursday (index 3). 12 December is a Saturday.
    const thursdayOnly = [false, false, false, true, false, false, false];
    addHabit('Bins', 480, thursdayOnly);
    addHabit('Gym', 420);
    await renderScreen(<Main />);
    expect(screen.getByText('Thursday, December 10.')).toBeTruthy();
    expect(screen.getByText('Bins')).toBeTruthy();
    expect(screen.getByLabelText('0 of 2 done, open routine')).toBeTruthy();
    // The phone sleeps through two midnights: no timer ran, only the clock moved.
    clock.set(clock.now() + 2 * DAY);
    await act(async () => { handlers.forEach((fn) => fn('active')); });
    expect(screen.getByText('Saturday, December 12.')).toBeTruthy();
    expect(screen.queryByText('Bins')).toBeNull();
    expect(screen.getByText('Gym')).toBeTruthy();
    expect(screen.getByLabelText('0 of 1 done, open routine')).toBeTruthy();
  });

  it('TODAY-Main-13 target 3 with 5 planned says "Tick 3 and the flame lights."', async () => {
    ['A', 'B', 'C', 'D', 'E'].forEach((n, i) => addHabit(n, 360 + i * 30));
    useHabits.setState({ target: 3 });
    await renderScreen(<Main />);
    expect(screen.getByText('Tick 3 and the flame lights.')).toBeTruthy();
  });

  it('TODAY-Main-13 target All counts every habit toward the flame', async () => {
    ['A', 'B'].forEach((n, i) => addHabit(n, 360 + i * 30));
    useHabits.setState({ target: 'all' });
    await renderScreen(<Main />);
    expect(screen.getByText('Tick 2 and the flame lights.')).toBeTruthy();
  });

  it('TODAY-Main-14 a water goal shows what is drunk of it', async () => {
    addHabit('Gym', 420);
    useWater.setState({ goal: 2500, goalHistory: [{ from: '1970-01-01', goalMl: 2500 }] });
    useWater.getState().add(1200);
    await renderScreen(<Main />);
    expect(screen.getByText('Water')).toBeTruthy();
    expect(screen.getByText('1.2 of 2.5 L')).toBeTruthy();
  });

  it('TODAY-Main-15 with nobody overdue there is no Calls row', async () => {
    addHabit('Gym', 420);
    await renderScreen(<Main />);
    expect(screen.queryByText('Calls')).toBeNull();
    expect(screen.getByText('Tasks')).toBeTruthy();
    expect(screen.getByText('Reminders')).toBeTruthy();
  });

  it('TODAY-Main-16 when the saved habits cannot be read Main says so, writes nothing, and Retry loads them', async () => {
    const saved = JSON.stringify({ state: { ...habitsEmpty(), habits: [{ id: 'h1', name: 'Saved habit', short: 'Saved', time: 420, days: EVERY, pauseIn: [], counts: true, icon: 'Sun', order: 0, activeFrom: '2026-01-01', flameFrom: '2026-01-01', archivedAt: null, createdAt: 1, updatedAt: 1, deletedAt: null }] }, version: 2 });
    await storage.flush();
    await AsyncStorage.setItem('lokin.habits', saved);
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('disk'));
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await act(async () => { await useHabits.persist.rehydrate(); });
    await renderScreen(<Main />);
    expect(screen.getByText("Couldn't load your data. Try again.")).toBeTruthy();
    expect(screen.queryByText('Start with one habit. Just one.')).toBeNull();
    // Edits made now must not replace what is on disk.
    useHabits.getState().add({ name: 'Intruder', short: 'Intruder', time: 480, days: EVERY, pauseIn: [], counts: true, icon: 'Sun' });
    await storage.flush();
    expect(await AsyncStorage.getItem('lokin.habits')).toBe(saved);
    await fireEvent.press(screen.getByText('Retry'));
    await act(async () => { await Promise.resolve(); await Promise.resolve(); });
    expect(await screen.findByText('Saved habit')).toBeTruthy();
    expect(screen.queryByText("Couldn't load your data. Try again.")).toBeNull();
  });
});
