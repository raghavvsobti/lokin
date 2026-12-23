import '@/features';
import * as router from 'expo-router';

import Routine from '@/app/Routine';
import Spark from '@/app/Spark';
import SparkShop from '@/app/SparkShop';
import { makeData, makeHabit, settled, tickOn, TODAY } from '@/features/habits/__tests__/helpers';
import { useGrindLook } from '@/features/habits/look';
import { useHabits } from '@/features/habits/store';
import { replay } from '@/features/habits/streak';
import { LevelUp } from '@/features/spark/LevelUp';
import { SparkBadge } from '@/features/spark/SparkBadge';
import { SparkPop } from '@/features/spark/SparkPop';
import { useSparkStore } from '@/features/spark/store';
import { useCloud } from '@/lib/cloud';
import { setLockedState } from '@/lib/lock';
import { registry } from '@/lib/registry';
import { empty as settingsEmpty, useSettings } from '@/lib/settings';
import { addDays } from '@/lib/time';
import { ToastHost } from '@/ui';
import { act, waitFor } from '@testing-library/react-native';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

jest.setTimeout(30_000);

beforeEach(() => {
  useTestClock(`${TODAY}T10:20`);
  registry.resetAll();
  (router.router.push as jest.Mock).mockClear();
  useSettings.setState({ ...settingsEmpty(), mode: 'local', onboarded: true });
  setLockedState(false);
  useCloud.setState({ status: 'idle' });
});

/** Yesterday and the day before lit, today open. Target 1 so a tick lights the flame. */
function habits(offsets: number[] = [-2, -1]) {
  const h = makeHabit({ id: 'a', name: 'Read', short: 'Read' });
  useHabits.setState(settled(makeData({ habits: [h], ticks: offsets.map((o) => tickOn('a', addDays(TODAY, o))), target: 1 })));
}

describe('Spark screen', () => {
  it('SPARK-90 shows the balance, the level, the way to the next one and the lifetime', async () => {
    useSparkStore.setState({ before: 2680 });
    await renderScreen(<Spark />);
    expect(screen.getByText('Spark')).toBeTruthy();
    expect(screen.getAllByText('2,680').length).toBeGreaterThan(0);
    expect(screen.getByText('Ember')).toBeTruthy();
    expect(screen.getByText('Level 6')).toBeTruthy();
    expect(screen.getByText('120 to Ember 3')).toBeTruthy();
    expect(screen.getByText('Lifetime 2,680')).toBeTruthy();
  });

  it('SPARK-91 This week lists what was earned by kind', async () => {
    habits([-1, 0]);
    await renderScreen(<Spark />);
    expect(screen.getByText('This week')).toBeTruthy();
    expect(screen.getByText('Habits')).toBeTruthy();
    expect(screen.getByText('Flame days')).toBeTruthy();
    expect(screen.getByText('How to earn')).toBeTruthy();
    expect(screen.getByText('Tick a habit')).toBeTruthy();
    expect(screen.getByText('Comeback')).toBeTruthy();
  });

  it('SPARK-92 the shop shows every item with its price and a Buy button', async () => {
    await renderScreen(<SparkShop />);
    expect(screen.getByText('Helpers')).toBeTruthy();
    expect(screen.getByText('Looks')).toBeTruthy();
    for (const [name, cost] of [['Streak freeze', '400'], ['Streak repair', '1,000'], ['Rest day pass', '250'], ['Double Spark day', '150'], ['Mystery box', '150'], ['Bike', '400'], ['Auto rickshaw', '600'], ['Rocket', '800'], ['Star mark', '200'], ['Heart mark', '200'], ['Chai theme', '800'], ['Aurora sky', '600']]) {
      expect(screen.getByText(name)).toBeTruthy();
      expect(screen.getAllByText(`${cost} Spark`).length).toBeGreaterThan(0);
    }
    expect(screen.getAllByText('Buy').length).toBeGreaterThanOrEqual(7);
  });

  it('SPARK-93 a buy asks first, then takes the Spark, adds the freeze and says so', async () => {
    useSparkStore.setState({ before: 1000 });
    habits([-3, -2]);
    await renderScreen(<><SparkShop /><ToastHost /></>);
    await fireEvent.press(screen.getAllByText('Buy')[0]);
    expect(await screen.findByText('Buy a streak freeze for 400 Spark?')).toBeTruthy();
    // nothing was taken yet
    expect(useSparkStore.getState().spent).toEqual([]);
    const confirm = screen.getAllByText('Buy').slice(-1)[0];
    await fireEvent.press(confirm);
    expect(await screen.findByText('Streak freeze added.')).toBeTruthy();
    expect(useSparkStore.getState().spent).toHaveLength(1);
    const h = useHabits.getState();
    // A bought freeze guards the days from today on. Yesterday stays missed, the freeze waits in hand.
    expect(replay(h.snapshots, h.boughtFreezes)).toMatchObject({ bought: 1 });
    expect(replay(h.snapshots, h.boughtFreezes).status.get(addDays(TODAY, -1))).toBe('missed');
    expect(screen.getByText('Streak freeze')).toBeTruthy();
  });

  it('SPARK-94 cancelling the confirm takes nothing', async () => {
    useSparkStore.setState({ before: 1000 });
    await renderScreen(<SparkShop />);
    await fireEvent.press(screen.getAllByText('Buy')[2]);
    expect(await screen.findByText('Buy a double Spark day for 150 Spark?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(useSparkStore.getState().spent).toEqual([]);
  });

  it('SPARK-95 a buy with too little Spark says how much is missing and opens no sheet', async () => {
    useSparkStore.setState({ before: 100 });
    await renderScreen(<><SparkShop /><ToastHost /></>);
    await fireEvent.press(screen.getAllByText('Buy')[0]);
    expect(await screen.findByText('You need 300 more Spark.')).toBeTruthy();
    expect(screen.queryByText('Buy a streak freeze for 400 Spark?')).toBeNull();
  });

  it('SPARK-96 an owned ride can be put on from the shop, and 3 bought freezes read 3 in hand', async () => {
    useSparkStore.setState({ before: 5000, owned: ['bike'] });
    habits([-3, -2, -1]);
    for (let i = 0; i < 3; i++) useHabits.getState().addBoughtFreeze();
    await renderScreen(<SparkShop />);
    expect(screen.getByText('3 in hand')).toBeTruthy();
    await fireEvent.press(screen.getByText('Wear'));
    expect(useGrindLook.getState().traveler).toBe('bike');
    await fireEvent.press(screen.getByText('Wearing'));
    expect(useGrindLook.getState().traveler).toBe('car');
  });
});

describe('Road style', () => {
  it('SPARK-100 the bike, auto, rocket, star and heart are locked until bought', async () => {
    habits();
    await renderScreen(<><Routine /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Road style'));
    expect(screen.getByLabelText('Bike, locked')).toBeTruthy();
    expect(screen.getByLabelText('Rocket, locked')).toBeTruthy();
    expect(screen.getByLabelText('Auto, locked')).toBeTruthy();
    expect(screen.getByLabelText('Star, locked')).toBeTruthy();
    expect(screen.getByLabelText('Heart, locked')).toBeTruthy();
    expect(screen.getByLabelText('Car')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Bike, locked'));
    expect(await screen.findByText('Bike costs 400 Spark.')).toBeTruthy();
    expect(useGrindLook.getState().traveler).not.toBe('bike');
  });

  it('SPARK-101 a bought ride can be picked', async () => {
    habits();
    useSparkStore.setState({ owned: ['bike', 'heart'] });
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByText('Road style'));
    await fireEvent.press(screen.getByLabelText('Bike'));
    await fireEvent.press(screen.getByLabelText('Heart'));
    expect(useGrindLook.getState()).toMatchObject({ traveler: 'bike', mark: 'heart' });
    expect(screen.getByLabelText('Rocket, locked')).toBeTruthy();
  });

  it('SPARK-103 a locked ride is bought in the sheet: it asks, takes the Spark and puts it on', async () => {
    habits();
    useSparkStore.setState({ before: 1000 });
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByText('Road style'));
    await fireEvent.press(screen.getByLabelText('Bike, locked'));
    expect(screen.getByText('Buy the bike for 400 Spark?')).toBeTruthy();
    expect(useSparkStore.getState().spent).toEqual([]);
    await fireEvent.press(screen.getByText('Buy'));
    expect(useSparkStore.getState().spent).toHaveLength(1);
    expect(useGrindLook.getState().traveler).toBe('bike');
    expect(screen.getByLabelText('Bike').props.accessibilityState.selected).toBe(true);
  });

  it('SPARK-104 Not now takes nothing, and too little Spark offers no Buy', async () => {
    habits();
    useSparkStore.setState({ before: 500 });
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByText('Road style'));
    await fireEvent.press(screen.getByLabelText('Star, locked'));
    await fireEvent.press(screen.getByText('Not now'));
    expect(screen.queryByText('Buy the star mark for 200 Spark?')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Rocket, locked'));
    expect(screen.getByText('Rocket costs 800 Spark.')).toBeTruthy();
    expect(screen.queryByText('Buy')).toBeNull();
    expect(useSparkStore.getState().spent).toEqual([]);
  });

  it('SPARK-102 a ride that is not bought falls back to the car on the road', async () => {
    habits();
    useGrindLook.setState({ traveler: 'rocket', mark: 'star' });
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByText('Road style'));
    expect(screen.getByLabelText('Car').props.accessibilityState.selected).toBe(true);
    expect(screen.getByLabelText('Flame').props.accessibilityState.selected).toBe(true);
  });
});

describe('badge, pop and level up', () => {
  it('SPARK-110 the badge shows the level and the balance and opens Spark', async () => {
    useSparkStore.setState({ before: 340 });
    await renderScreen(<SparkBadge />);
    expect(screen.getByText('Lv 2')).toBeTruthy();
    expect(screen.getByText('340')).toBeTruthy();
    const badge = screen.getByLabelText('Spark. Level 2. 340 Spark.');
    expect(badge.props.accessibilityRole).toBe('button');
    await fireEvent.press(badge);
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: expect.stringContaining('Spark') }));
  });

  it('SPARK-111 a "+10" floats up when today earns while the app is open, and not before', async () => {
    habits();
    await renderScreen(<SparkPop />);
    expect(screen.queryByText(/^\+/, { includeHiddenElements: true })).toBeNull();
    await act(async () => { useHabits.getState().tick('a', TODAY, true); });
    expect(await screen.findByText('+30', { includeHiddenElements: true })).toBeTruthy();
    await act(async () => { jest.advanceTimersByTime(1500); });
    expect(screen.queryByText('+30', { includeHiddenElements: true })).toBeNull();
  });

  it('SPARK-112 unticking shows no pop', async () => {
    habits([-1, 0]);
    await renderScreen(<SparkPop />);
    await act(async () => { useHabits.getState().tick('a', TODAY, false); });
    expect(screen.queryByText(/^\+/, { includeHiddenElements: true })).toBeNull();
  });

  it('SPARK-113 a level up opens a sheet once per level and points at the next unlock', async () => {
    useSparkStore.setState({ before: 50 });
    await renderScreen(<LevelUp />);
    // the first look only notes the level
    expect(screen.queryByText(/^Level \d/)).toBeNull();
    await waitFor(() => expect(useSparkStore.getState().seenLevel).toBe(0));
    await act(async () => { useSparkStore.setState({ before: 120 }); });
    expect(await screen.findByText('Level 1. Spark.')).toBeTruthy();
    expect(screen.getByText('Next unlock: Star mark, 200 Spark.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Not now'));
    expect(useSparkStore.getState().seenLevel).toBe(1);
    expect(screen.queryByText('Level 1. Spark.')).toBeNull();
    // the same level does not show again
    await act(async () => { useSparkStore.setState({ before: 130 }); });
    expect(screen.queryByText('Level 1. Spark.')).toBeNull();
  });

  it('SPARK-114 a level up waits for the lock, the sign-in and onboarding, and a first look is silent', async () => {
    // First look on a phone that already has Spark: noted, no sheet.
    useSparkStore.setState({ before: 700 });
    await renderScreen(<LevelUp />);
    await waitFor(() => expect(useSparkStore.getState().seenLevel).toBe(3));
    expect(screen.queryByText(/^Level \d/)).toBeNull();
    // Behind the lock nothing is decided: the level goes up, no sheet and no note until it opens.
    await act(async () => { setLockedState(true); });
    await act(async () => { useSparkStore.setState({ before: 1000 }); });
    expect(screen.queryByText(/^Level \d/)).toBeNull();
    expect(useSparkStore.getState().seenLevel).toBe(3);
    await act(async () => { setLockedState(false); jest.advanceTimersByTime(500); });
    expect(await screen.findByText(/^Level 4\./)).toBeTruthy();
  });

  it('SPARK-115 no level up over Login or onboarding', async () => {
    useSettings.setState({ mode: 'none', onboarded: false });
    useSparkStore.setState({ before: 50, seenLevel: 0 });
    await renderScreen(<LevelUp />);
    await act(async () => { useSparkStore.setState({ before: 400 }); });
    expect(screen.queryByText(/^Level \d/)).toBeNull();
    expect(useSparkStore.getState().seenLevel).toBe(0);
    await act(async () => { useSettings.setState({ mode: 'local', onboarded: true }); });
    expect(await screen.findByText(/^Level 2\./)).toBeTruthy();
  });

  it('SPARK-116 a level that arrives while the account is syncing is noted, not celebrated', async () => {
    useSparkStore.setState({ before: 0, seenLevel: 0 });
    await renderScreen(<LevelUp />);
    await act(async () => { useCloud.setState({ status: 'syncing' }); });
    await act(async () => { useSparkStore.setState({ before: 5000 }); });
    expect(screen.queryByText(/^Level \d/)).toBeNull();
    expect(useSparkStore.getState().seenLevel).toBeGreaterThan(5);
  });

  it('SPARK-117 two pops inside 1.2 s both go away', async () => {
    habits([-1]);
    await renderScreen(<SparkPop />);
    await act(async () => { useHabits.getState().tick('a', TODAY, true); });
    expect(await screen.findByText('+30', { includeHiddenElements: true })).toBeTruthy();
    await act(async () => { jest.advanceTimersByTime(600); });
    await act(async () => { useSparkStore.setState({ spent: [{ id: 'b', item: 'boost', cost: 0, at: 1, day: TODAY }] }); });
    await act(async () => { jest.advanceTimersByTime(1500); });
    expect(screen.queryByText(/^\+/, { includeHiddenElements: true })).toBeNull();
  });

  it('SPARK-118 a locked pill can still be pressed and tells what it costs', async () => {
    habits();
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByText('Road style'));
    const bike = screen.getByLabelText('Bike, locked');
    expect(bike.props.accessibilityState?.disabled).not.toBe(true);
    expect(bike.props.accessibilityHint).toBe('Locked. Costs 400 Spark.');
  });
});
