import '@/features/shell/selectors';
import '@/features/pending-stats';
import '@/features/squad/selectors';
import * as router from 'expo-router';

import Main from '@/app/index';
import Passphrase from '@/app/Passphrase';
import Settings from '@/app/Settings';
import { useHabits } from '@/features/habits/store';
import { WORDS } from '@/features/words/list';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { secureKeys } from '../mocks';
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

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true, name: 'Sam' });
  (router.router.push as jest.Mock).mockClear();
});

describe('First day on Main', () => {
  it('START-First-01 shows the first day content in place of the habit card when onboarded with no habits', async () => {
    await renderScreen(<Main />);
    expect(screen.getByText('Start with one habit. Just one.')).toBeTruthy();
    expect(screen.getByText('Or use a starter')).toBeTruthy();
  });

  it('START-First-02 hides the first day content once there is a habit', async () => {
    useHabits.getState().add({ name: 'Read', short: 'Read', time: 1200, days: EVERY, pauseIn: [], counts: true, icon: 'Sun' });
    await renderScreen(<Main />);
    expect(screen.queryByText('Start with one habit. Just one.')).toBeNull();
    expect(screen.queryByText('Or use a starter')).toBeNull();
    expect(screen.getAllByText('Read').length).toBeGreaterThan(0);
  });

  it('START-First-10 an empty Today shows streak 0 with an unlit flame and opens no Celebrate', async () => {
    await renderScreen(<Main />);
    expect(screen.getByLabelText('Streak, 0 days, not lit')).toBeTruthy();
    expect(screen.queryByLabelText(/Streak, .*, lit$/)).toBeNull();
    const pushed = (router.router.push as jest.Mock).mock.calls.flat().map(String);
    expect(pushed.some((p) => p.includes('Celebrate'))).toBe(false);
  });
});

describe('Recovery phrase in P1', () => {
  it('START-Passphrase-02 Settings has no recovery phrase row, the screen says not needed yet and no phrase is generated', async () => {
    await renderScreen(<Settings />);
    expect(screen.queryByText(/recovery phrase/i)).toBeNull();
    screen.unmount();
    await renderScreen(<Passphrase />);
    expect(screen.getAllByText('Not needed yet').length).toBeGreaterThan(0);
    expect(secureKeys()).toEqual([]);
    expect(useSettings.getState()).not.toHaveProperty('phrase');
  });

  it('START-Passphrase-03 the only bundled word list has no repeated word', () => {
    // Deviation: no phrase word list ships in P1 (D26). The one word list in the app is Word drop's.
    const words = WORDS.map((w) => w.word.trim().toLowerCase());
    expect(words.length).toBeGreaterThan(50);
    expect(new Set(words).size).toBe(words.length);
  });
});
