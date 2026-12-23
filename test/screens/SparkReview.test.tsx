import '@/features/alarms/store';
import '@/features/alarms/selectors';
import '@/features/shell/selectors';
import '@/features/kids/selectors';
import '@/features/kids/store';
import '@/features/pending-stats';
import '@/features';
import { act } from '@testing-library/react-native';
import { Text } from 'react-native';

import Settings from '@/app/Settings';
import Spark from '@/app/Spark';
import SparkShop from '@/app/SparkShop';
import { makeData, makeHabit, settled, tickOn, TODAY } from '@/features/habits/__tests__/helpers';
import { useGrindLook } from '@/features/habits/look';
import { useHabits } from '@/features/habits/store';
import { AppTheme, paidThemeOf } from '@/features/shell/AppTheme';
import * as hookActions from '@/features/spark/hookActions';
import { SparkPop, SYNC_GAP_MS } from '@/features/spark/SparkPop';
import { useSparkStore } from '@/features/spark/store';
import { setLockedState } from '@/lib/lock';
import { registry } from '@/lib/registry';
import { empty as settingsEmpty, setSettings, useSettings } from '@/lib/settings';
import { addDays } from '@/lib/time';
import { PAID_THEMES } from '@/theme/paid';
import { useTheme } from '@/theme';
import { themeOf } from '@/theme';
import { advance, useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

jest.setTimeout(30_000);

function Probe() {
  const t = useTheme();
  return <Text testID="probe">{t.theme}</Text>;
}
const probe = () => screen.getByTestId('probe').props.children as string;

beforeEach(() => {
  useTestClock(`${TODAY}T10:20`);
  registry.resetAll();
  useSettings.setState({ ...settingsEmpty(), mode: 'local', onboarded: true, name: 'Sam' });
  setLockedState(false);
});

const habit = () => {
  const h = makeHabit({ id: 'a', name: 'Read', short: 'Read' });
  useHabits.setState(settled(makeData({ habits: [h], ticks: [-2, -1].map((o) => tickOn('a', addDays(TODAY, o))), target: 1 })));
};

describe('a theme bought in the shop is the theme', () => {
  it('SPARK-200 buy a theme in the shop, wear it there, and the whole app wears it', async () => {
    habit();
    useSparkStore.setState({ before: 2000 });
    await renderScreen(<AppTheme><Probe /><SparkShop /></AppTheme>);
    expect(probe()).toBe('bodega');
    // Buy buttons in shelf order: freeze, repair, boost, mystery, bike, auto, rocket, star, heart, aurora, rain, city, monsoon, then chai.
    expect(screen.getByText('Chai theme')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Buy')[13]!);
    await fireEvent.press(screen.getAllByText('Buy').slice(-1)[0]!);
    expect(useSparkStore.getState().spent.map((p) => p.item)).toContain('theme:chai');
    // Bought, not worn yet: the app still has its free theme.
    expect(probe()).toBe('bodega');
    await fireEvent.press(screen.getByText('Wear'));
    // One id form everywhere: the shop id.
    expect(useGrindLook.getState().theme).toBe('theme:chai');
    expect(probe()).toBe('chai');
    expect(screen.getByText('Wearing')).toBeTruthy();
    // Taking it off puts the free theme back.
    await fireEvent.press(screen.getByText('Wearing'));
    expect(useGrindLook.getState().theme).toBeNull();
    expect(probe()).toBe('bodega');
  });

  it('SPARK-201 a paid theme is worn only while it is owned, in either id form, and a free theme in Settings stays under it', async () => {
    expect(paidThemeOf('theme:chai', [])).toBeNull();
    expect(paidThemeOf('theme:chai', ['theme:chai'])).toBe('chai');
    // An older save held the bare name.
    expect(paidThemeOf('chai', ['theme:chai'])).toBe('chai');
    expect(paidThemeOf('chai', [])).toBeNull();
    expect(paidThemeOf('theme:nope', ['theme:nope'])).toBeNull();
    expect(paidThemeOf(null, ['theme:chai'])).toBeNull();
    setSettings({ theme: 'matcha' });
    useGrindLook.setState({ theme: 'theme:chai' });
    await renderScreen(<AppTheme><Probe /></AppTheme>);
    expect(probe()).toBe('matcha');
    await act(async () => { useSparkStore.setState({ spent: [{ id: 'p1', item: 'theme:chai', cost: 800, at: 1 }] }); });
    expect(probe()).toBe('chai');
    await act(async () => { useSparkStore.setState({ spent: [] }); });
    expect(probe()).toBe('matcha');
  });

  it('SPARK-202 the Theme row in Settings names the theme that is on, a paid one included', async () => {
    useSparkStore.setState({ spent: [{ id: 'p1', item: 'theme:diwali', cost: 1500, at: 1 }] });
    await renderScreen(<AppTheme><Settings /></AppTheme>);
    expect(screen.queryByText(PAID_THEMES.diwali!.label)).toBeNull();
    await act(async () => { useGrindLook.setState({ theme: 'theme:diwali' }); });
    expect(screen.getByText(PAID_THEMES.diwali!.label)).toBeTruthy();
    expect(themeOf('diwali').label).toBe('Diwali gold');
  });
});

describe('Spark never says what the days are for', () => {
  it('SPARK-213 clean days are a row named Clean days, and the word Private is nowhere on the Spark screen', async () => {
    habit();
    registry.get('private')!.applySeed(Date.now());
    await renderScreen(<Spark />);
    expect(screen.getByText('Clean days')).toBeTruthy();
    expect(screen.getByText('A clean day')).toBeTruthy();
    expect(screen.queryByText(/private/i)).toBeNull();
    expect(screen.queryByText(/log 70/i)).toBeNull();
  });
});

describe('what the hooks owe is checked on tick changes, not on every change', () => {
  it('SPARK-215 ticking three habits quickly checks once now and once more after 2 seconds', async () => {
    const base = { activeFrom: addDays(TODAY, -90), flameFrom: addDays(TODAY, -90) };
    const hs = ['a', 'b', 'c'].map((id, i) => makeHabit({ id, name: id, order: i, ...base }));
    useHabits.setState(settled(makeData({ habits: hs, ticks: hs.map((h) => tickOn(h.id, addDays(TODAY, -1))), target: 1 })));
    const sync = jest.spyOn(hookActions, 'syncHooks');
    await renderScreen(<SparkPop />);
    expect(sync).not.toHaveBeenCalled();
    await act(async () => { useHabits.getState().tick('a', TODAY, true); });
    expect(sync).toHaveBeenCalledTimes(1);
    await act(async () => { advance(300); useHabits.getState().tick('b', TODAY, true); });
    await act(async () => { advance(300); useHabits.getState().tick('c', TODAY, true); });
    expect(sync).toHaveBeenCalledTimes(1);
    await act(async () => { advance(SYNC_GAP_MS); });
    expect(sync).toHaveBeenCalledTimes(2);
    await act(async () => { advance(SYNC_GAP_MS * 3); });
    expect(sync).toHaveBeenCalledTimes(2);
    // A change that is not a tick (the balance, a reward) does not check again.
    await act(async () => { useSparkStore.setState({ before: 500 }); });
    await act(async () => { advance(SYNC_GAP_MS * 3); });
    expect(sync).toHaveBeenCalledTimes(2);
    sync.mockRestore();
  });
});
