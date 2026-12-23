import Streak from '@/app/Streak';
import { makeHabit, tickOn } from '@/features/habits/__tests__/helpers';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { addDays } from '@/lib/time';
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

const TODAY = '2026-12-08';

jest.setTimeout(60_000);

beforeEach(() => {
  useTestClock(`${TODAY}T09:00`);
  registry.resetAll();
  useHabits.setState(habitsEmpty());
  useToday.setState(todayEmpty());
});

/** One habit ticked every day for `days` days up to and including today, with the days before today closed. */
function runOf(days: number, extra: ReturnType<typeof makeHabit>[] = []) {
  const h = makeHabit({ id: 'run', name: 'Read', short: 'Read', activeFrom: addDays(TODAY, -60), flameFrom: addDays(TODAY, -60) });
  const ticks = Array.from({ length: days }, (_, i) => tickOn('run', addDays(TODAY, -i)));
  useHabits.setState({ habits: [h, ...extra], ticks, target: 1 });
  useHabits.getState().settle();
}

describe('Streak', () => {
  it('TODAY-Streak-30 the target sheet lists three choices, checks the chosen one and leaves closed days alone', async () => {
    const extra = ['b', 'c'].map((id, i) => makeHabit({ id, name: id.toUpperCase(), short: id.toUpperCase(), order: 5 + i, activeFrom: addDays(TODAY, -60), flameFrom: addDays(TODAY, -60) }));
    runOf(24, extra);
    const closedBefore = JSON.stringify(useHabits.getState().snapshots);
    await renderScreen(<Streak />);
    expect(screen.getByLabelText('24 day streak, since Nov 15')).toBeTruthy();
    await fireEvent.press(screen.getByText('Keep it lit with'));
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes.map((b) => within(b).queryByText(/habit/) ?? within(b).queryByText('All habits')).map((n) => n?.props.children)).toEqual(['1 habit a day', '3 habits a day', 'All habits']);
    expect(boxes.map((b) => b.props.accessibilityState.checked)).toEqual([true, false, false]);
    await fireEvent.press(screen.getByText('All habits'));
    expect(useHabits.getState().target).toBe('all');
    expect(JSON.stringify(useHabits.getState().snapshots)).toBe(closedBefore);
    // Past days stay lit, so the run is still 23 days. Only today is open under the new target.
    expect(screen.getByLabelText('23 day streak, since Nov 15')).toBeTruthy();
    expect(screen.getByText('All habits')).toBeTruthy();
  });

  it('TODAY-Streak-31 a 24 day run reads "24 day streak, since" its first day', async () => {
    runOf(24);
    await renderScreen(<Streak />);
    const hero = screen.getByLabelText('24 day streak, since Nov 15');
    expect(within(hero).getByText('24')).toBeTruthy();
    expect(within(hero).getByText('day streak')).toBeTruthy();
  });

  it('TODAY-Streak-32 seven habits wrap onto a second row and every one is at least 44 high', async () => {
    const hs = Array.from({ length: 7 }, (_, i) => makeHabit({ id: `h${i}`, name: `Habit ${i}`, short: `H${i}`, order: i, activeFrom: addDays(TODAY, -60), flameFrom: addDays(TODAY, -60) }));
    useHabits.setState({ habits: hs });
    await renderScreen(<Streak />);
    const links = hs.map((h) => screen.getByLabelText(`${h.name}, 0 days`));
    for (const l of links) expect(l.props.style.minHeight).toBeGreaterThanOrEqual(44);
    const strip = links[0].parent!;
    expect(strip.props.style.flexWrap).toBe('wrap');
    // 20% each means five to a row, so seven habits make two rows.
    expect(links.every((l) => l.props.style.flexBasis === '20%')).toBe(true);
    expect(Math.ceil(7 / (100 / parseFloat(links[0].props.style.flexBasis)))).toBe(2);
  });

  it('TODAY-Streak-33 a day with every habit paused is "rest" in the calendar, not "missed"', async () => {
    const h = makeHabit({ id: 'a', name: 'Gym', short: 'Gym', pauseIn: ['Sick'], activeFrom: addDays(TODAY, -60), flameFrom: addDays(TODAY, -60) });
    useHabits.setState({ habits: [h], ticks: [], target: 1 });
    useToday.setState({ mode: 'Sick', modeUntil: TODAY, modeDays: { [addDays(TODAY, -2)]: 'Sick', [addDays(TODAY, -1)]: 'Sick', [TODAY]: 'Sick' } });
    useHabits.getState().settle();
    await renderScreen(<Streak />);
    expect(screen.getByLabelText('7, rest')).toBeTruthy();
    expect(screen.getByLabelText('6, rest')).toBeTruthy();
    // The days before the pause were really missed, so the calendar tells the two apart.
    expect(screen.getByLabelText('5, missed')).toBeTruthy();
    expect(screen.queryByLabelText('7, missed')).toBeNull();
  });

  it('TODAY-Streak-41 the hero says what today still needs and the freeze row says how to earn one', async () => {
    runOf(5);
    useHabits.setState({ ticks: useHabits.getState().ticks.filter((t) => t.day !== TODAY) });
    await renderScreen(<Streak />);
    expect(screen.getByText('1 more habit lights today.')).toBeTruthy();
    expect(screen.getByText('Saves one missed day. You earn one every 7 lit days.')).toBeTruthy();
  });
});
