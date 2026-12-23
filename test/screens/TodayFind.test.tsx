import { router } from 'expo-router';

import Main from '@/app/index';
import Search from '@/app/Search';
import { featureOf, tipFor } from '@/features/discover/catalog';
import { empty as discoverEmpty, useDiscover } from '@/features/discover/store';
import { registry } from '@/lib/registry';
import { advance, useTestClock } from '../clock';
import { act, fireEvent, renderScreen, screen, within } from '../render';

jest.mock('react-native-reanimated', () => {
  const { View, Text } = require('react-native');
  const Animated = { ScrollView: require('react-native').ScrollView, View, Text, createAnimatedComponent: <C,>(c: C): C => c };
  return {
    ...require('../reanimated-stub'),
    __esModule: true, default: Animated, Easing: { inOut: () => 0, out: () => 0, in: () => 0, quad: 0, cubic: 0 }, useReducedMotion: () => true,
    useSharedValue: <T,>(value: T) => ({ value }), useAnimatedStyle: () => ({}), withTiming: <T,>(v: T) => v, withRepeat: <T,>(v: T) => v, withDelay: <T,>(_d: number, v: T) => v,
  };
});

const push = router.push as jest.Mock;
const navigate = router.navigate as jest.Mock;
const NOW = '2026-12-14T10:00:00';

/** The demo gives Today habits; then the discover store is set to exactly what a test needs. */
const demoWith = (d: Partial<ReturnType<typeof discoverEmpty>>) => {
  registry.seedAll(Date.now());
  useDiscover.setState({ ...discoverEmpty(), ...d });
};

beforeEach(() => {
  registry.resetAll();
  useTestClock(NOW, 'Asia/Dubai');
  push.mockClear();
  navigate.mockClear();
});

describe('Today shortcuts and tip', () => {
  it('FIND-Today-01 pins then recents, then More; tapping opens the place', async () => {
    demoWith({ pins: ['Vault'], opened: { Water: Date.now() } });
    await renderScreen(<Main />);
    const chips = screen.getAllByLabelText(/^Shortcut, /).map((n) => n.props.accessibilityLabel);
    expect(chips).toEqual(['Shortcut, The vault', 'Shortcut, Water', 'Shortcut, More']);
    expect(screen.getByText('Your shortcuts')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Shortcut, The vault'));
    expect(push).toHaveBeenLastCalledWith({ pathname: '/Vault', params: undefined });
    await fireEvent.press(screen.getByLabelText('Shortcut, More'));
    expect(navigate).toHaveBeenLastCalledWith('/more');
  });

  it('FIND-Today-02 no pins and nothing opened: no shortcuts section', async () => {
    demoWith({});
    await renderScreen(<Main />);
    expect(screen.queryByText('Your shortcuts')).toBeNull();
    expect(screen.queryAllByLabelText(/^Shortcut, /)).toHaveLength(0);
  });

  it('FIND-Today-03 the tip shows a never-opened place and Open goes there', async () => {
    demoWith({});
    const want = tipFor(useDiscover.getState(), '2026-12-14')!;
    await renderScreen(<Main />);
    expect(screen.getByText('Try this')).toBeTruthy();
    // The place may also sit in a row below, so the name can show twice.
    expect(screen.getAllByText(want.name).length).toBeGreaterThan(0);
    expect(screen.getByText(want.line)).toBeTruthy();
    // The sample memory from this day last year has an Open button too, so look inside the tip card.
    await fireEvent.press(within(screen.getByText('Try this').parent!.parent!).getByText('Open'));
    expect(push).toHaveBeenLastCalledWith({ pathname: `/${want.id}`, params: undefined });
  });

  it('FIND-Today-04 Not for me stores the skip and the card changes', async () => {
    demoWith({});
    const first = tipFor(useDiscover.getState(), '2026-12-14')!;
    await renderScreen(<Main />);
    await fireEvent.press(screen.getByText('Not for me'));
    expect(useDiscover.getState().skipped).toEqual([first.id]);
    const next = tipFor(useDiscover.getState(), '2026-12-14')!;
    expect(next.id).not.toBe(first.id);
    expect(screen.getByText(next.name)).toBeTruthy();
    expect(screen.queryByText(featureOf(first.id)!.line)).toBeNull();
  });

  it('FIND-Today-05 tips switched off: no card', async () => {
    demoWith({ tips: false });
    await renderScreen(<Main />);
    expect(screen.queryByText('Try this')).toBeNull();
    expect(screen.queryByText('Not for me')).toBeNull();
  });

  it('FIND-Today-06 a switched-off place leaves Today', async () => {
    demoWith({});
    await renderScreen(<Main />);
    expect(screen.getByText('Year in pixels')).toBeTruthy();
    await act(async () => { useDiscover.getState().setOn('Pixels', false); });
    expect(screen.queryByText('Year in pixels')).toBeNull();
    expect(screen.getByText('Time capsule')).toBeTruthy();
  });
});

const type = async (q: string) => {
  await fireEvent.changeText(screen.getByLabelText('Find anything'), q);
  await act(async () => { advance(130); });
};

describe('Search finds places', () => {
  it('FIND-Search-01 every switched-on place is found by its name', async () => {
    useDiscover.setState(discoverEmpty());
    await renderScreen(<Search />);
    for (const name of ['The vault', 'Wake-up calls', 'Year in pixels', 'Fit check']) {
      await type(name);
      expect(screen.getAllByLabelText(new RegExp(`^${name}\\.`)).length).toBeGreaterThan(0);
    }
  });

  it('FIND-Search-02 the catalog words find a place', async () => {
    useDiscover.setState(discoverEmpty());
    await renderScreen(<Search />);
    await type('passport');
    expect(screen.getAllByLabelText(/^The vault\./).length).toBeGreaterThan(0);
  });

  it('FIND-Search-03 a switched-off place is not found', async () => {
    useDiscover.setState({ ...discoverEmpty(), off: ['Vault'] });
    await renderScreen(<Search />);
    await type('passport');
    expect(screen.queryAllByLabelText(/^The vault\./)).toHaveLength(0);
    await type('the vault');
    expect(screen.queryAllByLabelText(/^The vault\./)).toHaveLength(0);
  });

  it('FIND-Search-04 Browse everything opens More, also when nothing is found', async () => {
    await renderScreen(<Search />);
    await fireEvent.press(screen.getByText('Browse everything'));
    expect(navigate).toHaveBeenLastCalledWith('/more');
    await type('flurbo');
    expect(screen.getByText('Nothing found. Browse everything instead.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Browse everything'));
    expect(navigate).toHaveBeenLastCalledWith('/more');
  });
});
