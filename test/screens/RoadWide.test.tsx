import '@/features';

import { makeHabit } from '@/features/habits/__tests__/helpers';
import { Road, type RoadStop } from '@/features/habits/Road';
import { RoadWide } from '@/features/habits/RoadWide';
import { ABOVE_END, BELOW_TOP, cardHeight, EDGE_PAD, END_PAD, extraHeight, layoutWide, PIN_GAP, roomFor, WIDE_H } from '@/features/habits/road-wide';
import * as ui from '@/ui';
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
jest.mock('@/ui', () => ({ ...jest.requireActual('@/ui'), useBento: jest.fn(() => false) }));

const LONG = 'Call the electricity board about the broken meter';
const stops: RoadStop[] = [
  { h: makeHabit({ id: 'a', name: 'Wake up', time: 360, end: 375 }), phase: 'done', days: 25 },
  { h: makeHabit({ id: 'b', name: LONG, time: 420, end: 480 }), phase: 'now', days: 3, extra: '2 of 3 steps' },
  { h: makeHabit({ id: 'c', name: 'Read', time: 1290, end: 1320 }), phase: 'later', days: 6 },
];
const props = (over = {}) => ({ stops, nowMin: 440, traveler: 'car' as const, mark: 'check' as const, onTick: jest.fn(), onOpen: jest.fn(), onTraveler: jest.fn(), ...over });

describe('layoutWide', () => {
  it('puts pins in order with room for the cards, and widens past the box when it must', () => {
    const geo = layoutWide(stops.map((s) => s.h), 440, 1000);
    expect(geo.xs).toHaveLength(3);
    expect(geo.xs[0]).toBe(EDGE_PAD);
    geo.xs.forEach((x, i) => { if (i) expect(x - geo.xs[i - 1]!).toBeGreaterThanOrEqual(PIN_GAP); });
    expect(geo.width).toBeGreaterThanOrEqual(1000);
    expect(geo.nowX).toBeGreaterThan(geo.xs[0]!);
    expect(geo.nowX).toBeLessThan(geo.xs[2]!);
    const many = Array.from({ length: 12 }, (_, i) => makeHabit({ id: `m${i}`, time: 360 + i * 5, end: 365 + i * 5 }));
    const wide = layoutWide(many, 400, 1000);
    expect(wide.width).toBe(wide.xs[11]! + END_PAD);
    expect(wide.width).toBeGreaterThan(1000);
  });
  it('leaves room for the tallest card on each side, Tick it included', () => {
    const hot = { name: 'Read a chapter of a book', hot: true, status: 'short' as const };
    const plain = { name: 'Gym', hot: false, status: null };
    // The card to do, above the road: it hangs up from ABOVE_END and must not start above the scene.
    const up = roomFor([hot, plain]);
    expect(ABOVE_END + up).toBeGreaterThanOrEqual(cardHeight(hot));
    // The same card below the road must end inside the scene.
    const down = roomFor([plain, { ...hot, extra: '2 of 3 steps' }]);
    expect(WIDE_H + 2 * down + 12 - (BELOW_TOP + down)).toBeGreaterThanOrEqual(cardHeight({ ...hot, extra: '2 of 3 steps' }));
    expect(roomFor([plain, plain])).toBe(0);
  });
  it('grows the scene for names past two lines', () => {
    expect(extraHeight([{ name: 'Gym' }])).toBe(0);
    expect(extraHeight([{ name: LONG }])).toBeGreaterThan(0);
  });
});

describe('RoadWide', () => {
  it('lists every stop in order, with the whole name', async () => {
    await renderScreen(<RoadWide {...props()} />);
    const pins = screen.getAllByRole('checkbox');
    expect(pins.map((p) => p.props.accessibilityLabel)).toEqual(['Untick Wake up', `Tick ${LONG}`, 'Tick Read']);
    expect(screen.getByText(LONG).props.numberOfLines).toBeUndefined();
    expect(screen.getByText('6:00 am')).toBeTruthy();
  });
  it('Tick it ticks the stop to do', async () => {
    const p = props();
    await renderScreen(<RoadWide {...p} />);
    await fireEvent.press(screen.getByText('Tick it'));
    expect(p.onTick).toHaveBeenCalledWith('b');
  });
  it('puts Tick it on the next stop when none is under way', async () => {
    const p = props({ stops: [{ ...stops[0]!, phase: 'done' }, { ...stops[2]!, phase: 'next' }], nowMin: 700 });
    await renderScreen(<RoadWide {...p} />);
    await fireEvent.press(screen.getByLabelText('Mark Read done'));
    expect(p.onTick).toHaveBeenCalledWith('c');
  });
  it('opens, holds and ticks from the pin', async () => {
    const onHold = jest.fn();
    const p = props({ onHold });
    await renderScreen(<RoadWide {...p} />);
    await fireEvent.press(screen.getByLabelText(/^Wake up, /));
    expect(p.onOpen).toHaveBeenCalledWith('a');
    await fireEvent(screen.getByLabelText(/^Read, /), 'longPress');
    expect(onHold).toHaveBeenCalledWith('c');
    await fireEvent.press(screen.getByLabelText('Tick Read'));
    expect(p.onTick).toHaveBeenCalledWith('c');
    await fireEvent.press(screen.getByLabelText(/^Now /));
    expect(p.onTraveler).toHaveBeenCalled();
  });
});

describe('Road', () => {
  it('keeps the vertical road on phones and in Classic', async () => {
    (ui.useBento as jest.Mock).mockReturnValue(false);
    await renderScreen(<Road {...props()} />);
    expect(screen.getByTestId('road-full')).toBeTruthy();
    expect(screen.getByText('Finish')).toBeTruthy();
    expect(screen.queryByText('Tick it')).toBeTruthy();
    expect(screen.getAllByLabelText(/^Tick /).length).toBeGreaterThan(0);
  });
  it('runs the road sideways in Bento', async () => {
    (ui.useBento as jest.Mock).mockReturnValue(true);
    await renderScreen(<Road {...props()} />);
    expect(screen.getByText('Day ends 10:00 pm')).toBeTruthy();
    expect(screen.queryByText('Finish. Every stop done.')).toBeNull();
  });
});
