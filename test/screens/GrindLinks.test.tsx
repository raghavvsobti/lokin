import '@/features';
import * as router from 'expo-router';
import MeditatePlay from '@/app/MeditatePlay';
import GymDay from '@/app/GymDay';
import { PendingCard } from '@/features/links/PendingCard';
import { useGym, planFrom, TEMPLATE, type GymSession } from '@/features/gym/store';
import { useHabits } from '@/features/habits/store';
import { useLinks } from '@/features/links/store';
import { setAudioForTests } from '@/features/zen/audio';
import { empty, useZen, type ZenSession } from '@/features/zen/store';
import { registry } from '@/lib/registry';
import { create } from '@/lib/record';
import { atMin } from '@/lib/time';
import { ToastHost } from '@/ui';
import { advance, useTestClock } from '../clock';
import { fakeAudio, settle, storedAudio, type FakeAudio } from '../growAudio';
import { act, fireEvent, renderScreen, screen } from '../render';

jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setAudioModeAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => undefined), deactivateKeepAwake: jest.fn(async () => undefined) }));
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => false, default: require('../reanimated-stub').default }));

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const NEW = { short: 'x', time: 420, days: [true, true, true, true, true, true, true], pauseIn: [], counts: true, icon: 'Sun' } as Record<string, unknown>;
const addHabit = (name: string, extra: object = {}) => useHabits.getState().add({ ...NEW, name, ...extra } as never);
const sess = (): ZenSession =>
  create<ZenSession>({ id: 'z1', name: 'Morning calm', kind: 'Morning', secs: 724, fade: true, loop: false, media: null, legacyUri: null, missing: false, origin: 'calm.mp3', bytes: 1000, lastPlayedAt: null, sample: false } as never);

let audio: FakeAudio;
beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-10T12:00', 'UTC'); // a Thursday
  (router.router.back as jest.Mock).mockClear();
  audio = fakeAudio(600);
});
afterEach(() => { setAudioForTests(null); });

async function playToEnd() {
  const media = await storedAudio('zen', 'calm.mp3');
  useZen.setState({ ...empty(), sessions: [{ ...sess(), media, secs: 600 }] });
  params({ id: 'z1' });
  await renderScreen(<><MeditatePlay /><ToastHost /></>);
  await settle(act);
  await act(async () => { audio.push({}); });
  await act(async () => { audio.push({ playing: true, currentTime: 0 }); });
  await act(async () => { advance(90_000); });
  await act(async () => { audio.push({ playing: true, currentTime: 90 }); });
  await act(async () => { audio.push({ playing: false, currentTime: 600, didJustFinish: true }); });
}

describe('Zen end asks to tick the linked habit', () => {
  it('GRIND-Link-30 after a Zen session the question appears with Tick it and Not now, and nothing is ticked yet', async () => {
    const id = addHabit('Meditation');
    await playToEnd();
    expect(await screen.findByText('You finished a Zen session. Tick Meditation?')).toBeTruthy();
    expect(screen.getByText('Not now')).toBeTruthy();
    expect(useHabits.getState().ticks.some((t) => t.habitId === id)).toBe(false);
  });

  it('GRIND-Link-31 Tick it ticks today and the toast says so', async () => {
    const id = addHabit('Meditation');
    await playToEnd();
    await fireEvent.press(await screen.findByText('Tick it'));
    expect(useHabits.getState().ticks.filter((t) => t.habitId === id).map((t) => t.day)).toEqual(['2026-12-10']);
    expect(await screen.findByText(/^Meditation ticked\./)).toBeTruthy();
    expect(screen.queryByText('Tick it')).toBeNull();
  });

  it('GRIND-Link-32 Not now remembers the answer for the day', async () => {
    const id = addHabit('Meditation');
    await playToEnd();
    await fireEvent.press(await screen.findByText('Not now'));
    expect(useLinks.getState().asked['2026-12-10']).toEqual([id]);
    expect(useHabits.getState().ticks).toHaveLength(0);
  });

  it('GRIND-Link-33 no question when the habit is not linked to Zen', async () => {
    addHabit('Meditation', { link: null });
    addHabit('Read');
    await playToEnd();
    expect(screen.getByText(/^Done\./)).toBeTruthy();
    expect(screen.queryByText(/Tick \w+\?/)).toBeNull();
  });
});

describe('Gym finish asks to tick the linked habit', () => {
  const ppl = () => useGym.getState().savePlan({ split: 'PPL', days: planFrom(TEMPLATE.PPL), defaultRestSec: 90, units: 'kg', alarmId: null });
  const active = (): GymSession => ({
    id: 'g1', createdAt: 1, updatedAt: 1, deletedAt: null, date: '2026-12-10', dayIndex: 3, type: 'Push', startedAt: atMin('2026-12-10', 420), endedAt: null, status: 'active',
    sets: [{ exerciseId: 'bench-press', index: 0, reps: 8, weightKg: 50, doneAt: atMin('2026-12-10', 421) }], restEndsAt: null, restNext: '',
  });

  it('GRIND-Link-34 finishing a gym day asks "You finished your gym day. Tick Gym?" and Tick it ticks Gym', async () => {
    ppl();
    useGym.setState((d) => ({ sessions: [...d.sessions, active()] }));
    const id = addHabit('Gym');
    params({ day: '3' });
    await renderScreen(<><GymDay /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Finish'));
    expect(await screen.findByText('You finished your gym day. Tick Gym?')).toBeTruthy();
    expect(router.router.back).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Tick it'));
    expect(useHabits.getState().ticks.filter((t) => t.habitId === id).map((t) => t.day)).toEqual(['2026-12-10']);
    expect(router.router.back).toHaveBeenCalled();
  });

  it('GRIND-Link-35 with no linked habit finishing goes straight back', async () => {
    ppl();
    useGym.setState((d) => ({ sessions: [...d.sessions, active()] }));
    addHabit('Read');
    params({ day: '3' });
    await renderScreen(<GymDay />);
    await fireEvent.press(screen.getByText('Finish'));
    expect(screen.queryByText(/Tick \w+\?/)).toBeNull();
    expect(router.router.back).toHaveBeenCalled();
  });
});

describe('PendingCard', () => {
  it('GRIND-Link-36 shows the question when a linked thing is done and the habit is not ticked, and nothing otherwise', async () => {
    const id = addHabit('Meditation');
    await renderScreen(<PendingCard />);
    expect(screen.queryByText(/Tick Meditation/)).toBeNull();
    await act(async () => { useZen.setState({ ...empty(), log: [{ id: '2026-12-10', day: '2026-12-10', secs: 700, createdAt: 1, updatedAt: 1, deletedAt: null }] }); });
    expect(screen.getByText('You finished a Zen session. Tick Meditation?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Tick it'));
    expect(useHabits.getState().ticks.some((t) => t.habitId === id)).toBe(true);
    expect(screen.queryByText(/Tick Meditation/)).toBeNull();
  });
});
