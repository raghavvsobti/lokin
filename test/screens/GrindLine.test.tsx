import '@/features';
import * as router from 'expo-router';

import Routine from '@/app/Routine';
import { makeHabit, tickOn } from '@/features/habits/__tests__/helpers';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useToday, empty as todayEmpty } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen } from '../render';

jest.mock('react-native-reanimated', () => {
  const { View, Text } = require('react-native');
  const Animated = { ScrollView: require('react-native').ScrollView, View, Text, createAnimatedComponent: <C,>(c: C): C => c };
  return {
    ...require('../reanimated-stub'),
    __esModule: true, default: Animated, Easing: { inOut: () => 0, quad: 0 }, useReducedMotion: () => false,
    useSharedValue: <T,>(value: T) => ({ value }), useAnimatedStyle: () => ({}), withTiming: <T,>(v: T) => v, withRepeat: <T,>(v: T) => v,
  };
});

jest.setTimeout(60_000);

const EVERY = [true, true, true, true, true, true, true];
// 2026-12-10 is a Thursday.
const MON_ONLY = [true, false, false, false, false, false, false];

function setup(at = '2026-12-10T10:20') {
  useTestClock(at);
  registry.resetAll();
  useToday.setState(todayEmpty());
  useHabits.setState({
    ...habitsEmpty(),
    habits: [
      makeHabit({ id: 'gym', name: 'Gym', short: 'Gym', time: 420, end: 480, order: 1, days: EVERY }),
      makeHabit({ id: 'office', name: 'Office', short: 'Office', time: 600, end: 1080, order: 2, days: EVERY }),
      makeHabit({ id: 'read', name: 'Read', short: 'Read', time: 1290, end: 1320, order: 3, days: EVERY }),
      makeHabit({ id: 'mon', name: 'Monday thing', short: 'Mon', time: 540, order: 4, days: MON_ONLY }),
    ],
  });
  (router.router.push as jest.Mock).mockClear();
}

describe('Routine timeline', () => {
  it('GRIND-Line-05 every row shows its start and end and its length', async () => {
    setup();
    await renderScreen(<Routine />);
    expect(screen.getByText('7:00 to 8:00 am, 1 h')).toBeTruthy();
    expect(screen.getByText('10:00 am to 6:00 pm, 8 h')).toBeTruthy();
    expect(screen.getByText('9:30 to 10:00 pm, 30 min')).toBeTruthy();
  });

  it('GRIND-Line-06 at 10:20 Office is Now, the unticked Gym is Missed and Read is Next', async () => {
    setup();
    await renderScreen(<Routine />);
    expect(screen.getByText('Now')).toBeTruthy();
    expect(screen.getByText('Ends in 7 h 40 min')).toBeTruthy();
    expect(screen.getByText('Missed. Still counts if you tick it.')).toBeTruthy();
    expect(screen.getByText('Next')).toBeTruthy();
    expect(screen.getByText('In 11 h 10 min')).toBeTruthy();
    expect(screen.getByText('Now: Office until 6:00 pm')).toBeTruthy();
    expect(screen.getByText('Now 10:20 am')).toBeTruthy();
  });

  it('GRIND-Line-07 ticking a row lights its flame and the count goes up', async () => {
    setup();
    await renderScreen(<Routine />);
    expect(screen.getByText('0 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Tick Gym'));
    expect(useHabits.getState().ticks.filter((t) => t.habitId === 'gym' && t.deletedAt === null)).toHaveLength(1);
    expect(screen.getByText('1 of 3')).toBeTruthy();
    expect(screen.queryByText('Missed. Still counts if you tick it.')).toBeNull();
    expect(screen.getByLabelText('Untick Gym')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Untick Gym'));
    expect(screen.getByText('0 of 3')).toBeTruthy();
  });

  it('GRIND-Line-08 a ticked row is done and the day line says so when all are done', async () => {
    setup();
    useHabits.setState({ ticks: ['gym', 'office', 'read'].map((id) => tickOn(id, '2026-12-10')), target: 'all' });
    await renderScreen(<Routine />);
    expect(screen.getByText('3 of 3')).toBeTruthy();
    expect(screen.getByText('All done. Flame is lit.')).toBeTruthy();
  });

  it('GRIND-Line-09 a habit that is not scheduled today sits under Not today with the reason', async () => {
    setup();
    await renderScreen(<Routine />);
    expect(screen.getByText('Not today')).toBeTruthy();
    expect(screen.getByText('Monday thing')).toBeTruthy();
    expect(screen.getByText('Not today. Mondays')).toBeTruthy();
    expect(screen.queryByLabelText(/^Tick Monday thing/)).toBeNull();
  });

  it('GRIND-Line-10 tapping a card opens the stop, and Streak and settings opens the habit', async () => {
    setup();
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByLabelText(/^Office, /));
    await fireEvent.press(screen.getByText('Streak and settings'));
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Habit', params: { id: 'office' } }));
  });

  it('GRIND-Line-11 Reorder shows the drag list, a habit moves and Done goes back', async () => {
    setup();
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByText('Reorder'));
    expect(screen.queryByText('Now 10:20 am')).toBeNull();
    await fireEvent(screen.getByLabelText(/^Gym, /), 'accessibilityAction', { nativeEvent: { actionName: 'moveDown' } });
    expect(useHabits.getState().habits.map((h) => h.name).slice(0, 2)).toEqual(['Office', 'Gym']);
    await fireEvent.press(screen.getByText('Done'));
    expect(screen.getByText('Now 10:20 am')).toBeTruthy();
    expect(screen.queryByText('Done')).toBeNull();
  });

  it('GRIND-Line-12 an old habit with no end runs 30 minutes', async () => {
    setup('2026-12-10T08:00');
    useHabits.setState({ habits: [makeHabit({ id: 'old', name: 'Old', short: 'Old', time: 540, days: EVERY })] });
    await renderScreen(<Routine />);
    expect(screen.getByText('9:00 to 9:30 am, 30 min')).toBeTruthy();
  });
});

describe('Routine road', () => {
  it('GRIND-Road-10 tapping the traveler says where the day stands', async () => {
    setup();
    const { ToastHost } = require('@/ui');
    await renderScreen(<><Routine /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Now 10:20 am'));
    expect(await screen.findByText('Office. 7 h 40 min left.')).toBeTruthy();
  });

  it('GRIND-Road-11 Road style picks the traveler and what a finished stop shows', async () => {
    setup();
    const { useGrindLook } = require('@/features/habits/look');
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByText('Road style'));
    await fireEvent.press(screen.getByText('Car'));
    await fireEvent.press(screen.getByText('Check'));
    expect(useGrindLook.getState()).toMatchObject({ traveler: 'car', mark: 'check' });
  });
});

describe('Stop sheet and past days', () => {
  it('GRIND-Steps-10 a card opens the stop: add steps, and the last tick ticks the stop', async () => {
    setup();
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByLabelText(/^Read, /));
    expect(screen.getByText('Steps are optional. They reset every day.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('New step'), 'Pick the book');
    await fireEvent.press(screen.getByLabelText('Add step'));
    expect(screen.getByText('0 of 1')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Pick the book'));
    expect(screen.getByText('1 of 1')).toBeTruthy();
    expect(screen.getByLabelText('Untick Read')).toBeTruthy();
    expect(screen.getAllByText('1 of 1 step').length).toBeGreaterThan(0);
  });

  it('GRIND-Sheet-02 Mark as done ticks the stop and then reads Done. Tap to undo', async () => {
    setup();
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByLabelText(/^Read, /));
    await fireEvent.press(screen.getByLabelText('Mark as done'));
    expect(screen.getByLabelText('Done. Tap to undo')).toBeTruthy();
  });

  it('GRIND-Sheet-03 done steps move after open ones and Edit steps shows remove buttons', async () => {
    setup();
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByLabelText(/^Read, /));
    for (const t of ['First', 'Second']) {
      await fireEvent.changeText(screen.getByLabelText('New step'), t);
      await fireEvent.press(screen.getByLabelText('Add step'));
    }
    await fireEvent.press(screen.getByLabelText('First'));
    const order = screen.getAllByRole('checkbox').map((n) => n.props.accessibilityLabel);
    expect(order.slice(-2)).toEqual(['Second', 'First']);
    await fireEvent.press(screen.getByText('Edit steps'));
    expect(screen.getByLabelText('Remove First')).toBeTruthy();
  });

  it('GRIND-Steps-11 the sheet keeps a note and shows it on the card', async () => {
    setup();
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByLabelText(/^Gym, /));
    await fireEvent.changeText(screen.getByLabelText('Note'), 'Carry a towel');
    expect(require('@/features/habits/stops').useStops.getState().notes.gym).toBe('Carry a towel');
    expect(screen.getAllByText('Note').length).toBe(2);
  });

  it('GRIND-Past-10 Past days opens from the grind and a day opens to its stops', async () => {
    setup();
    useHabits.setState({ ticks: [tickOn('gym', '2026-12-09' as never)] });
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByText('Past days'));
    expect(router.router.push).toHaveBeenCalled();
    const { default: GrindPast } = require('@/app/GrindPast');
    await renderScreen(<GrindPast />);
    await fireEvent.press(screen.getAllByText('Show')[0]!);
    expect(screen.getByText('Done')).toBeTruthy();
    expect(screen.getAllByText('Missed').length).toBeGreaterThan(0);
  });
});

describe('Stop looks', () => {
  it('GRIND-Look-10 the card on now has its own Tick it button', async () => {
    setup();
    await renderScreen(<Routine />);
    await fireEvent.press(screen.getByLabelText('Mark Office done'));
    expect(screen.getByLabelText('Untick Office')).toBeTruthy();
  });
});
