import '@/features';
// The worklets native module is missing in jest, so reanimated cannot load (F12). The bottle only needs these.
jest.mock('react-native-reanimated', () => {
  const RN = require('react-native');
  const id = <T,>(to: T): T => to;
  return {
    ...require('../reanimated-stub'),
    __esModule: true,
    default: { ScrollView: RN.ScrollView, View: RN.View, Text: RN.Text, createAnimatedComponent: <C,>(c: C): C => c },
    Easing: { linear: 0, ease: 0, inOut: () => 0, out: () => 0, in: () => 0, quad: 0, sin: 0 },
    useReducedMotion: () => true, useSharedValue: <T,>(value: T) => ({ value }), useAnimatedStyle: () => ({}), useAnimatedProps: () => ({}),
    cancelAnimation: () => undefined, withTiming: id, withSpring: id, withRepeat: id, withSequence: id, withDelay: (_d: number, v: unknown) => v,
  };
});
import { PixelRatio, StyleSheet } from 'react-native';

import Glow from '@/app/glow';
import Pings from '@/app/Pings';
import QuickAdd from '@/app/QuickAdd';
import Water from '@/app/Water';
import { blankMed, useMedicine } from '@/features/medicine/store';
import { buildBrief, type BriefInput } from '@/features/today/brief';
import { planWater, stepGoal } from '@/features/water/logic';
import { useWater, useWaterToday } from '@/features/water/store';
import { litres } from '@/lib/format';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';
import { act, fireEvent, renderHook, renderScreen, screen } from '../render';
import { advance, useTestClock } from '../clock';
import { setLocale } from '../mocks';

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useTestClock('2026-12-10T13:00:00', 'UTC');
});
const flat = (el: { props: { style?: unknown } }) => StyleSheet.flatten(el.props.style as object) as Record<string, number>;
const live = () => useWater.getState().entries.filter((e) => e.deletedAt === null);

describe('Glow tab and water numbers', () => {
  it('GLOW-Health-14 at midnight the day key changes and water today is 0', async () => {
    useTestClock('2026-12-10T23:59:30', 'UTC');
    useWater.getState().add(500);
    const { result } = await renderHook(() => useWaterToday());
    expect(result.current).toBe(500);
    await act(async () => { advance(20_000); });
    expect(result.current).toBe(500); // 23:59:50
    await act(async () => { advance(20_000); });
    expect(result.current).toBe(0); // 00:00:10
  });

  it('GLOW-Health-15 with locale de-DE 1.25 L reads "1,25 L"', () => {
    setLocale({ languageTag: 'de-DE', regionCode: 'DE' });
    expect(litres(1250)).toBe('1,25 L');
  });

  it('GLOW-Health-17 a 60 character medicine name wraps at font scale 2 and its row stays 44 tall', async () => {
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    const name = 'Long acting extended release formulation of the medicine 600';
    expect(name).toHaveLength(60);
    useMedicine.getState().save({ ...blankMed(), name, remindTimes: [480] });
    await renderScreen(<Glow />);
    const label = screen.getByText(name);
    expect(label.props.numberOfLines).toBeUndefined();
    expect(label.props.ellipsizeMode).toBeUndefined();
    const row = screen.getByLabelText(new RegExp(`^${name}\\.`));
    expect(flat(row).minHeight).toBeGreaterThanOrEqual(44);
  });
});

describe('Water', () => {
  it('GLOW-Water-11 at a 5 L goal the raise button leaves it at 5 L', async () => {
    expect(stepGoal(5000, 1)).toBe(5000);
    useWater.getState().setGoal(5000);
    await renderScreen(<Water />);
    await fireEvent.press(screen.getByLabelText('Raise goal to 5 litres'));
    expect(useWater.getState().goal).toBe(5000);
    expect(screen.getAllByText('5 L').length).toBeGreaterThan(0);
  });

  it('GLOW-Water-21 QuickAdd "drank 2 glasses" with a 250 ml glass writes one 500 ml entry from quickadd', async () => {
    useWater.getState().setMode('Glass');
    useWater.getState().setSize(250);
    await renderScreen(<QuickAdd />);
    await fireEvent.changeText(screen.getByLabelText('What happened?'), 'drank 2 glasses');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    await act(async () => {});
    expect(live()).toHaveLength(1);
    expect(live()[0]).toMatchObject({ ml: 500, source: 'quickadd' });
  });
});

describe('Water across screens', () => {
  const briefInput = (drunkMl: number): BriefInput => ({
    habits: [], tomorrowHabits: [], mode: null, restDay: false, streak: { n: 0, lit: true, needed: 1, done: 1, freezes: 0 }, events: [], tomorrowEvent: null,
    mainQuest: null, tasksDue: 0, tasksLate: 0, remindersDue: 0, medicine: null, dosesOpen: null, call: null, birthdayToday: null, birthdayTomorrow: null,
    water: { goalMl: 2500, drunkMl }, habitCount: 1,
  });

  it('GLOW-X-02 the Brief line and the Water screen agree on the litres left, from the same formatter', async () => {
    const line = buildBrief('night', briefInput(1300), 1300).lines.find((l) => l.id === 'N4')!;
    // Water.tsx speaks a litre figure as litres(ml) with " L" turned into " litres".
    const spoken = litres(2500 - 1300).replace(/\s?L$/, ' litres');
    expect(spoken).toBe('1.2 litres');
    expect(line.text).toBe(`${spoken} of water to go.`);
    useWater.getState().add(1300);
    await renderScreen(<Water />);
    expect(screen.getByText('1.3 L')).toBeTruthy();
    expect(screen.getByText('of 2.5 L')).toBeTruthy();
  });

  it('GLOW-X-03 the water ping body is built from the live total, so 1.2 L drunk reads "1.2 L so far"', () => {
    useWater.getState().setRemind({ on: true, start: 9 * 60, end: 20 * 60, gapMin: 90 });
    useWater.getState().add(1200);
    const at = atMin('2026-12-10', 13 * 60, 'UTC');
    const first = planWater(useWater.getState(), at)[0];
    expect(first.body).toBe('1.2 L so far. A glass now?');
    useWater.getState().add(300);
    expect(planWater(useWater.getState(), at)[0].body).toBe('1.5 L so far. A glass now?');
  });

  it('GLOW-X-04 the Pings water row reads "Every 90 min, 9 am to 8 pm"', async () => {
    useWater.getState().setRemind({ on: true, start: 9 * 60, end: 20 * 60, gapMin: 90 });
    await renderScreen(<Pings />);
    expect(await screen.findByText('Every 90 min, 9 am to 8 pm')).toBeTruthy();
  });
});
