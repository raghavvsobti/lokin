import * as RN from 'react-native';

import Main from '@/app/index';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { useSettings } from '@/lib/settings';
import { registry } from '@/lib/registry';
import { create } from '@/lib/record';
import { useTestClock } from '../clock';
import { renderScreen, screen } from '../render';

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

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  registry.resetAll();
  // The Card top. The Sky top has its own file, TodaySky.test.tsx.
  useSettings.setState({ homeTop: 'card' });
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
  const h = create({ name: 'Gym', time: 420, days: EVERY, order: 0, startDay: '2026-12-01' } as never, Date.now()) as never;
  useHabits.setState({ habits: [h] });
});
afterEach(() => { jest.restoreAllMocks(); });

const wideWeb = (width: number) => {
  Object.defineProperty(RN.Platform, 'OS', { configurable: true, get: () => 'web' });
  jest.spyOn(RN, 'useWindowDimensions').mockReturnValue({ width, height: 900, scale: 1, fontScale: 1 });
};

describe('Today web layouts', () => {
  it('TODAY-Bento-01 Classic on a wide web window keeps the old single column', async () => {
    wideWeb(1440);
    useSettings.setState({ webLayout: 'classic' });
    await renderScreen(<Main />);
    expect(screen.queryByLabelText('Open the shop')).toBeNull();
    expect(screen.queryByText(/ day streak$/)).toBeNull();
    expect(screen.getByLabelText(/done, open routine$/)).toBeTruthy();
  });

  it('TODAY-Bento-02 Bento on a wide web window shows the day card and tiles', async () => {
    wideWeb(1440);
    useSettings.setState({ webLayout: 'bento' });
    await renderScreen(<Main />);
    expect(screen.getByText(/ day streak$/)).toBeTruthy();
  });
});
