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

import Glow from '@/app/glow';
import { useGlow } from '@/features/glow/store';
import { blankMed, useMedicine } from '@/features/medicine/store';
import { setMode } from '@/features/today/actions';
import { useWater } from '@/features/water/store';
import { ToastHost } from '@/ui';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';
import { act, fireEvent, renderScreen, screen } from '../render';
import { advance, useTestClock } from '../clock';

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T13:00:00', 'UTC');
});

const addMed = (p: Partial<ReturnType<typeof blankMed>>) => useMedicine.getState().save({ ...blankMed(), ...p });
const liveEntries = () => useWater.getState().entries.filter((e) => e.deletedAt === null);

describe('Glow tab', () => {
  it('GLOW-Health-01 a fresh install shows 0 L, "Add your first medicine" and no sample text', async () => {
    await renderScreen(<Glow />);
    expect(screen.getByText('Add your first medicine')).toBeTruthy();
    expect(screen.getAllByText(/^0(\.0+)? L$/).length).toBeGreaterThan(0);
    for (const t of [/Dal/, /Vitamin D/, /Kut Kings/]) expect(screen.queryByText(t)).toBeNull();
  });

  it('GLOW-Health-11 an empty cabinet says "No medicine added yet."', async () => {
    await renderScreen(<Glow />);
    expect(screen.getByText('No medicine added yet.')).toBeTruthy();
  });

  it('GLOW-Health-12 medicines with nothing due read "Nothing due today"', async () => {
    addMed({ name: 'ORS', expiry: '2028-01-31' });
    await renderScreen(<Glow />);
    expect(screen.getByText('Nothing due today')).toBeTruthy();
    expect(screen.queryByText('Add your first medicine')).toBeNull();
  });

  it('GLOW-Health-02 the quick button adds a quarter bottle and offers Undo', async () => {
    await renderScreen(<><Glow /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Add ¼ bottle'));
    expect(liveEntries().map((e) => e.ml)).toEqual([250]);
    expect(await screen.findByText('Undo')).toBeTruthy();
  });

  it('GLOW-Health-03 Undo tombstones exactly that entry', async () => {
    await renderScreen(<><Glow /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Add ¼ bottle'));
    await fireEvent.press(await screen.findByText('Undo'));
    expect(liveEntries()).toHaveLength(0);
    expect(useWater.getState().entries[0].deletedAt).not.toBeNull();
  });

  it('GLOW-Health-07 a meal card nobody touched writes nothing', async () => {
    const r = await renderScreen(<Glow />);
    await r.unmount();
    expect(useGlow.getState().meals).toHaveLength(0);
  });

  it('GLOW-Health-06 tapping Eating out with no food writes the place', async () => {
    await renderScreen(<Glow />);
    await fireEvent.press(screen.getByText('Eating out'));
    expect(useGlow.getState().meals).toEqual([expect.objectContaining({ slot: 'Lunch', day: '2026-12-10', place: 'Eating out', food: '' })]);
  });

  it('typed food is saved after 800 ms, and is not lost when the screen closes sooner', async () => {
    const r = await renderScreen(<Glow />);
    await fireEvent.changeText(screen.getByLabelText('What you ate'), 'Dosa');
    await act(async () => { advance(900); });
    expect(useGlow.getState().meals[0]?.food).toBe('Dosa');
    await fireEvent.changeText(screen.getByLabelText('What you ate'), 'Dosa and chutney');
    await r.unmount();
    expect(useGlow.getState().meals[0]?.food).toBe('Dosa and chutney');
  });

  it('GLOW-Health-10 a medicine expiring in 12 days reads "Expires in 12 days"', async () => {
    addMed({ name: 'Antacid', expiry: '2026-12-22', expiryPrecision: 'day' });
    await renderScreen(<Glow />);
    expect(screen.getByText('Expires in 12 days')).toBeTruthy();
  });

  it('GLOW-Health-16 the Take button reads the name and the dose count', async () => {
    addMed({ name: 'Vitamin D', remindTimes: [480, 780, 1200] });
    await renderScreen(<Glow />);
    expect(screen.getByLabelText('Take Vitamin D, 1 of 3')).toBeTruthy();
  });

  it('an expired medicine with a reminder says Expired on its row', async () => {
    addMed({ name: 'Old syrup', remindTimes: [480], expiry: '2026-11-30', expiryPrecision: 'day' });
    await renderScreen(<Glow />);
    expect(screen.getByText(/^Expired/)).toBeTruthy();
  });

  it('a finished prescription course no longer asks to be taken', async () => {
    addMed({ name: 'Amoxicillin', remindTimes: [480], prescribed: true, course: { startsOn: '2026-11-20', endsOn: '2026-12-03' } });
    await renderScreen(<Glow />);
    expect(screen.queryByLabelText(/^Take Amoxicillin/)).toBeNull();
  });

  it('GLOW-Health-13 an active sickness on day 2 with Sick mode on', async () => {
    useGlow.setState({ illnesses: [{ ...useGlow.getState().startIllness('Fever'), startedAt: atMin('2026-12-09', 20 * 60) }] });
    setMode('Sick');
    await renderScreen(<Glow />);
    expect(screen.getByText('Day 2. Fever')).toBeTruthy();
    expect(screen.getByText('Rest while sick')).toBeTruthy();
  });

  it('GLOW-Health-19 Recharge says what it holds, never "Not connected" (sleep is logged by hand)', async () => {
    await renderScreen(<Glow />);
    expect(screen.queryByText('Not connected')).toBeNull();
    expect(screen.getByText('Sleep, steps and gym')).toBeTruthy();
  });
});
