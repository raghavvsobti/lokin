import * as router from 'expo-router';

import Celebrate from '@/app/Celebrate';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

const mockMotion = { reduce: false, repeat: jest.fn(<T,>(v: T) => v) };
jest.mock('react-native-reanimated', () => {
  const { View, Text } = require('react-native');
  const Animated = { ScrollView: require('react-native').ScrollView, View, Text, createAnimatedComponent: <C,>(c: C): C => c };
  return {
    ...require('../reanimated-stub'),
    __esModule: true, default: Animated, Easing: { inOut: () => 0, quad: 0 }, useReducedMotion: () => mockMotion.reduce,
    useSharedValue: <T,>(value: T) => ({ value }), useAnimatedStyle: () => ({}), withTiming: <T,>(v: T) => v, withRepeat: (v: unknown) => mockMotion.repeat(v),
  };
});

const EVERY = [true, true, true, true, true, true, true];
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
  mockMotion.reduce = false;
  mockMotion.repeat.mockClear();
  (router.router.push as jest.Mock).mockClear();
  (router.router.navigate as jest.Mock).mockClear();
});

const queue = (scope: string, n: number) => {
  const c = useHabits.getState().queueCelebration(scope, '2026-12-04', n);
  params({ cid: c.id });
  return c;
};
const pooja = () => useHabits.getState().add({ name: 'Paath pooja', short: 'Pooja', time: 400, days: EVERY, pauseIn: [], counts: true, icon: 'Lotus' });

describe('Celebrate', () => {
  it('TODAY-Celebrate-03 a habit milestone reads "Pooja, 7 day streak"', async () => {
    queue(pooja(), 7);
    await renderScreen(<Celebrate />);
    expect(screen.getByText('Pooja, 7 day streak')).toBeTruthy();
    expect(screen.queryByText(/day pooja/)).toBeNull();
  });

  it('TODAY-Celebrate-04 one day is "1 day streak"', async () => {
    queue('main', 1);
    await renderScreen(<Celebrate />);
    expect(screen.getByLabelText('1 day streak')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('day streak')).toBeTruthy();
  });

  it('TODAY-Celebrate-06 with reduce motion on the flame does not flicker', async () => {
    queue('main', 7);
    mockMotion.reduce = true;
    await renderScreen(<Celebrate />);
    expect(screen.getByText('Keep it lit')).toBeTruthy();
    expect(mockMotion.repeat).not.toHaveBeenCalled();
  });

  it('TODAY-Celebrate-06 without reduce motion the flame does flicker', async () => {
    queue('main', 7);
    await renderScreen(<Celebrate />);
    expect(mockMotion.repeat).toHaveBeenCalled();
  });

  it('TODAY-Celebrate-07 "Keep it lit" goes back to Main and Celebrate is not pushed again', async () => {
    queue('main', 7);
    await renderScreen(<Celebrate />);
    await fireEvent.press(screen.getByText('Keep it lit'));
    expect(router.router.navigate).toHaveBeenCalledWith('/');
    expect(router.router.push).not.toHaveBeenCalled();
  });

  it('TODAY-Celebrate-07 with another milestone waiting it opens that one instead of Main', async () => {
    const id = pooja();
    const first = useHabits.getState().queueCelebration('main', '2026-12-04', 7);
    const second = useHabits.getState().queueCelebration(id, '2026-12-04', 7);
    params({ cid: first.id });
    await renderScreen(<Celebrate />);
    await fireEvent.press(screen.getByText('Keep it lit'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ params: { cid: second.id } }));
  });

  it('TODAY-Celebrate-10 with long text (as at double text size) the number and line can wrap and the button is still there', async () => {
    const id = useHabits.getState().add({ name: 'Read the long book', short: 'Longname', time: 400, days: EVERY, pauseIn: [], counts: true, icon: 'Lotus' });
    queue(id, 100);
    await renderScreen(<Celebrate />);
    const head = screen.getByText('Longname, 100 day streak');
    expect(head.props.numberOfLines).toBeUndefined();
    expect(screen.getByText('100').props.numberOfLines).toBeUndefined();
    expect(screen.getByText('Triple digits. Legend behaviour.').props.numberOfLines).toBeUndefined();
    const btn = screen.getByText('Keep it lit');
    expect(btn).toBeTruthy();
    expect(btn.props.numberOfLines).toBeUndefined();
  });
});
