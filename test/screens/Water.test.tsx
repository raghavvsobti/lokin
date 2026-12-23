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
import * as Notifications from 'expo-notifications';

import Water from '@/app/Water';
import { useWater } from '@/features/water/store';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';
import { ToastHost } from '@/ui';
import { fireEvent, renderScreen, screen } from '../render';
import { useTestClock } from '../clock';

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T13:00:00', 'UTC');
});
const liveMl = () => useWater.getState().entries.filter((e) => e.deletedAt === null).map((e) => e.ml);

describe('Water', () => {
  it('GLOW-Water-03 half a 1 L bottle adds 500 ml with an Undo toast', async () => {
    await renderScreen(<><Water /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText('Add ½ bottle'));
    expect(liveMl()).toEqual([500]);
    expect(await screen.findByText('Added 500 ml')).toBeTruthy();
  });

  it('GLOW-Water-04 two 150 ml glasses add one 300 ml entry', async () => {
    useWater.getState().setMode('Glass');
    useWater.getState().setSize(150);
    await renderScreen(<Water />);
    await fireEvent.press(screen.getByLabelText('Add 2 glasses'));
    expect(liveMl()).toEqual([300]);
  });

  it('GLOW-Water-07 an entry from yesterday only: Undo is disabled and yesterday stays', async () => {
    useWater.getState().add(250, 'app', atMin('2026-12-09', 20 * 60));
    await renderScreen(<Water />);
    const undo = screen.getByText('Undo');
    await fireEvent.press(undo);
    expect(liveMl()).toEqual([250]);
  });

  it('GLOW-Water-12 the goal card carries the fluid limit note', async () => {
    await renderScreen(<Water />);
    expect(screen.getByText("Told to limit fluids? Use your doctor's number.")).toBeTruthy();
  });

  it('GLOW-Water-23 the lower goal button speaks litres', async () => {
    await renderScreen(<Water />);
    expect(screen.getByLabelText('Lower goal to 2.25 litres')).toBeTruthy();
  });

  it('GLOW-Water-18 deleting one of three drinks lowers the total and Undo restores it', async () => {
    for (const ml of [250, 300, 400]) useWater.getState().add(ml);
    await renderScreen(<><Water /><ToastHost /></>);
    await fireEvent.press(screen.getByLabelText(/today\. Open today's drinks$/));
    await fireEvent.press((await screen.findAllByText('Delete'))[0]);
    expect(liveMl()).toHaveLength(2);
    expect(liveMl().reduce((a, b) => a + b, 0)).toBeLessThan(950);
    await fireEvent.press((await screen.findAllByText('Undo')).slice(-1)[0]);
    expect(liveMl().reduce((a, b) => a + b, 0)).toBe(950);
  });

  it('GLOW-Water-17 denied permission: the row says notifications are off', async () => {
    (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, status: 'denied', canAskAgain: false });
    (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false, status: 'denied', canAskAgain: false });
    useWater.getState().setRemind({ on: false });
    await renderScreen(<Water />);
    await fireEvent.press(screen.getByRole('switch'));
    expect(await screen.findByText('Notifications are off, so reminders will not ring.')).toBeTruthy();
  });

  it('an empty reminder window is called out', async () => {
    useWater.getState().setRemind({ on: true, start: 1200, end: 540 });
    await renderScreen(<Water />);
    expect(screen.getByText('Until must be later than From, or nothing will ring.')).toBeTruthy();
  });
});

describe('Water reminder gap and sound', () => {
  it('GLOW-Water-60 the gap has quick picks: 1 hour and 30 min set it in one tap, and any other gap reads Custom', async () => {
    useWater.getState().setRemind({ on: true, gapMin: 90 });
    await renderScreen(<Water />);
    await fireEvent.press(screen.getByText('1 hour'));
    expect(useWater.getState().remind.gapMin).toBe(60);
    expect(screen.getByText('Every hour')).toBeTruthy();
    await fireEvent.press(screen.getByText('30 min'));
    expect(useWater.getState().remind.gapMin).toBe(30);
    await fireEvent.press(screen.getByLabelText('Longer gap'));
    expect(useWater.getState().remind.gapMin).toBe(45);
    expect(screen.getByText('Every 45 min')).toBeTruthy();
  });

  it('GLOW-Water-61 Hear it plays the pouring sound the ping uses', async () => {
    const play = jest.fn();
    jest.doMock('expo-audio', () => ({ createAudioPlayer: () => ({ play, seekTo: jest.fn(async () => undefined) }) }));
    useWater.getState().setRemind({ on: true });
    await renderScreen(<Water />);
    await fireEvent.press(screen.getByText('Hear it'));
    expect(play).toHaveBeenCalledTimes(1);
    jest.dontMock('expo-audio');
  });
});
