import '@/features';
import * as router from 'expo-router';

import Habit from '@/app/Habit';
import { makeHabit, tickOn } from '@/features/habits/__tests__/helpers';
import { useAlarms, newAlarm } from '@/features/alarms/store';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { addDays } from '@/lib/time';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, within } from '../render';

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
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const FROM = '2026-10-01';

function setup(at: string, over: Partial<ReturnType<typeof makeHabit>> = {}, tickOffsets: number[] = []) {
  useTestClock(at);
  const today = at.slice(0, 10);
  const h = makeHabit({ id: 'h1', name: 'Gym', short: 'Gym', activeFrom: FROM, flameFrom: FROM, days: EVERY, ...over });
  useHabits.setState({ habits: [h], ticks: tickOffsets.map((o) => tickOn('h1', addDays(today, o))), target: 1 });
  params({ id: 'h1' });
  return { today, h };
}

jest.setTimeout(60_000);

beforeEach(() => {
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
  useAlarms.setState({ alarms: [], legacyWish: null });
  (router.router.push as jest.Mock).mockClear();
  (router.router.back as jest.Mock).mockClear();
  (router.router.replace as jest.Mock).mockClear();
});

describe('Habit', () => {
  it('TODAY-Habit-02 a 6 day streak has no "See day" button and says day 7 is 1 day away', async () => {
    setup('2026-12-10T09:00', {}, [0, -1, -2, -3, -4, -5]);
    await renderScreen(<Habit />);
    expect(screen.queryByText(/See day/)).toBeNull();
    expect(screen.getByText('Day 7 is 1 day away.')).toBeTruthy();
  });

  it('TODAY-Habit-03 before noon yesterday can be ticked from here, with an Undo', async () => {
    setup('2026-12-10T11:59');
    await renderScreen(<><Habit /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Tick yesterday'));
    expect(useHabits.getState().ticks.filter((t) => t.deletedAt === null).map((t) => t.day)).toEqual(['2026-12-09']);
    expect(screen.getByText('Yesterday ticked.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(useHabits.getState().ticks.filter((t) => t.deletedAt === null)).toHaveLength(0);
  });

  it('TODAY-Habit-04 from noon there is no tick action for yesterday', async () => {
    setup('2026-12-10T12:00');
    await renderScreen(<Habit />);
    expect(screen.getByText('Missed a tap?')).toBeTruthy();
    expect(screen.queryByText('Tick yesterday')).toBeNull();
    expect(screen.queryByText('Ticked')).toBeNull();
  });

  it('TODAY-Habit-06 a habit that was not planned yesterday offers no fix', async () => {
    // 10 December 2026 is a Thursday, so yesterday was a Wednesday (index 2).
    setup('2026-12-10T09:00', { days: [true, true, false, true, true, true, true] });
    await renderScreen(<Habit />);
    expect(screen.queryByText('Tick yesterday')).toBeNull();
    // Another day of the week is planned, so the same habit does offer it.
    useHabits.setState({ habits: [{ ...useHabits.getState().habits[0], days: EVERY }] });
    await renderScreen(<Habit />);
    expect(screen.getByText('Tick yesterday')).toBeTruthy();
  });

  it('TODAY-Habit-08 a habit with no alarm shows "Add" and opens AlarmEdit for that habit', async () => {
    setup('2026-12-10T09:00');
    await renderScreen(<Habit />);
    expect(screen.getByText('Add')).toBeTruthy();
    await fireEvent.press(screen.getByText('Alarm'));
    expect(router.router.push).toHaveBeenCalledWith({ pathname: '/AlarmEdit', params: { habit: 'h1' } });
  });

  it('TODAY-Habit-08 a habit with an alarm shows when it rings and opens that alarm', async () => {
    const { h } = setup('2026-12-10T09:00');
    const a = create({ ...newAlarm({ label: 'Gym', timeMin: h.time - 10, habitId: 'h1', ping: 'habit' }) } as never) as never as { id: string };
    useAlarms.setState({ alarms: [a] as never });
    await renderScreen(<Habit />);
    expect(screen.getByText('10 min before')).toBeTruthy();
    await fireEvent.press(screen.getByText('Alarm'));
    expect(router.router.push).toHaveBeenCalledWith({ pathname: '/AlarmEdit', params: { id: a.id } });
  });

  it('TODAY-Habit-09 an archived habit opened by id says it is gone and Back leaves the screen', async () => {
    setup('2026-12-10T09:00');
    useHabits.getState().archive('h1');
    await renderScreen(<Habit />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
    expect(screen.queryByText('Tick today')).toBeNull();
    await fireEvent.press(screen.getByText('Back'));
    expect(router.router.back).toHaveBeenCalled();
  });

  it('TODAY-Habit-10 the month line uses the short name: "Pooja: 4 of 5 so far."', async () => {
    // 6 December: the 1st to the 5th are planned, 1, 2, 3 and 5 were done, today is not counted yet.
    setup('2026-12-06T09:00', { name: 'Paath pooja', short: 'Pooja' }, [-5, -4, -3, -1]);
    await renderScreen(<Habit />);
    expect(screen.getByText('Pooja: 4 of 5 so far.')).toBeTruthy();
  });

  it('TODAY-Habit-11 the Tick today button ticks today and the streak goes up by one', async () => {
    setup('2026-12-10T09:00', {}, [-1, -2, -3]);
    await renderScreen(<Habit />);
    expect(screen.getByLabelText('10, today')).toBeTruthy();
    expect(within(screen.getByText('days now').parent!).getByText('3')).toBeTruthy();
    await fireEvent.press(screen.getByText('Tick today'));
    expect(useHabits.getState().ticks.some((t) => t.day === '2026-12-10' && t.deletedAt === null)).toBe(true);
    expect(screen.getByText('Ticked today. Tap to undo')).toBeTruthy();
    expect(screen.getByLabelText('10, done, today')).toBeTruthy();
    expect(within(screen.getByText('days now').parent!).getByText('4')).toBeTruthy();
    expect(screen.getByText('Day 7 is 3 days away.')).toBeTruthy();
  });

  it('TODAY-Habit-30 skipping is explained before you do it, and the alarm row shows the time it rings', async () => {
    const { h } = setup('2026-12-10T09:00');
    const a = create({ ...newAlarm({ label: 'Gym', timeMin: h.time - 10, habitId: 'h1', ping: 'habit' }) } as never) as never as { id: string };
    useAlarms.setState({ alarms: [a] as never });
    await renderScreen(<Habit />);
    expect(screen.getByText('Sick or away? Skip today. It will not count as missed.')).toBeTruthy();
    expect(screen.getByText('6:50 am')).toBeTruthy();
    await fireEvent.press(screen.getByText('Skip today'));
    expect(screen.queryByText('Sick or away? Skip today. It will not count as missed.')).toBeNull();
    expect(screen.getByText('Skipped days do not count as missed. Your streak holds.')).toBeTruthy();
  });
});
