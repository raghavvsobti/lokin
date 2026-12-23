import '@/features';
import * as router from 'expo-router';
import MeditatePlay from '@/app/MeditatePlay';
import Meditate from '@/app/Meditate';
import { useHabits } from '@/features/habits/store';
import { useLinks } from '@/features/links/store';
import { setAudioForTests } from '@/features/zen/audio';
import * as focus from '@/features/zen/focus';
import { quietMem } from '@/features/zen/quiet';
import { empty, useZen, type ZenSession } from '@/features/zen/store';
import { registry } from '@/lib/registry';
import { create } from '@/lib/record';
import { advance, useTestClock } from '../clock';
import { fakeAudio, settle, storedAudio, type FakeAudio } from '../growAudio';
import { asAndroid } from '../mocks';
import { act, fireEvent, renderScreen, screen } from '../render';

const mockPhone = { platform: 'android', access: true, dnd: false, airplane: false, back: null as null | (() => void) };
jest.mock('@/features/zen/focus', () => ({
  quietPlatform: () => mockPhone.platform,
  hasDndAccess: jest.fn(() => mockPhone.access),
  openDndAccess: jest.fn(),
  dndIsOn: jest.fn(() => mockPhone.dnd),
  setDnd: jest.fn((on: boolean) => { mockPhone.dnd = on; }),
  isAirplaneOn: jest.fn(() => mockPhone.airplane),
  openAirplaneSettings: jest.fn(),
  onReturn: jest.fn((fn: () => void) => { mockPhone.back = fn; return () => { mockPhone.back = null; }; }),
}));
jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setAudioModeAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => undefined), deactivateKeepAwake: jest.fn(async () => undefined) }));
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => false, default: require('../reanimated-stub').default }));

const fx = focus as jest.Mocked<typeof focus>;
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const sess = (): ZenSession =>
  create<ZenSession>({ id: 'z1', name: 'Morning calm', kind: 'Morning', secs: 724, fade: true, loop: false, media: null, legacyUri: null, missing: false, origin: 'calm.mp3', bytes: 1000, lastPlayedAt: null, sample: false } as never);

let audio: FakeAudio;
beforeEach(async () => {
  registry.resetAll();
  jest.clearAllMocks();
  quietMem.clear();
  Object.assign(mockPhone, { platform: 'android', access: true, dnd: false, airplane: false, back: null });
  asAndroid();
  useTestClock('2026-12-10T12:00', 'UTC');
  audio = fakeAudio(600);
  const media = await storedAudio('zen', 'calm.mp3');
  useZen.setState({ ...empty(), sessions: [{ ...sess(), media, secs: 600 }] });
  params({ id: 'z1' });
});
afterEach(() => { setAudioForTests(null); });

const open = async () => { await renderScreen(<MeditatePlay />); await settle(act); };
const loaded = async () => { await act(async () => { audio.push({}); }); };
const finishSession = async () => {
  await act(async () => { audio.push({ playing: true, currentTime: 0 }); });
  await act(async () => { advance(90_000); });
  await act(async () => { audio.push({ playing: true, currentTime: 90 }); });
  await act(async () => { audio.push({ playing: false, currentTime: 600, didJustFinish: true }); });
};

describe('Quiet Zen start', () => {
  it('ZEN-Quiet-10 on Android the sheet shows before any audio starts, with the exact words', async () => {
    await open();
    await loaded();
    expect(screen.getByText('Go quiet first?')).toBeTruthy();
    expect(screen.getByText('Betterish turns on Do Not Disturb for this session and turns it off when you finish. Airplane mode is yours to flip: Android does not let apps do it.')).toBeTruthy();
    for (const label of ['Go quiet', 'Open airplane mode', 'Start without', 'Do not ask again']) expect(screen.getByText(label)).toBeTruthy();
    expect(audio.log.created).toBe(0);
    expect(audio.log.plays).toBe(0);
  });

  it('ZEN-Quiet-11 Go quiet with access turns Do Not Disturb on, then starts', async () => {
    await open();
    await fireEvent.press(screen.getByText('Go quiet'));
    expect(fx.setDnd).toHaveBeenCalledWith(true);
    await settle(act);
    await loaded();
    expect(audio.log.plays).toBe(1);
    expect(quietMem.get().dndWasOff).toBe(true);
  });

  it('ZEN-Quiet-12 Go quiet without access opens the access screen, explains, and carries on when the person comes back with access', async () => {
    mockPhone.access = false;
    await open();
    await fireEvent.press(screen.getByText('Go quiet'));
    expect(fx.openDndAccess).toHaveBeenCalledTimes(1);
    expect(fx.setDnd).not.toHaveBeenCalled();
    expect(screen.getByText('Betterish needs Do Not Disturb access first. Turn it on for Betterish, then come back.')).toBeTruthy();
    expect(audio.log.created).toBe(0);
    mockPhone.access = true;
    await act(async () => { mockPhone.back?.(); });
    expect(fx.setDnd).toHaveBeenCalledWith(true);
    await settle(act);
    await loaded();
    expect(audio.log.plays).toBe(1);
  });

  it('ZEN-Quiet-13 coming back without access keeps the sheet and changes nothing', async () => {
    mockPhone.access = false;
    await open();
    await fireEvent.press(screen.getByText('Go quiet'));
    await act(async () => { mockPhone.back?.(); });
    expect(screen.getByText('Access is still off. Try again, or start without.')).toBeTruthy();
    expect(fx.setDnd).not.toHaveBeenCalled();
    expect(audio.log.created).toBe(0);
  });

  it('ZEN-Quiet-14 Start without starts the audio and changes nothing', async () => {
    await open();
    await fireEvent.press(screen.getByText('Start without'));
    await settle(act);
    await loaded();
    expect(audio.log.plays).toBe(1);
    expect(fx.setDnd).not.toHaveBeenCalled();
    expect(quietMem.pending()).toBe(false);
  });

  it('ZEN-Quiet-15 Open airplane mode opens the system panel and keeps the sheet', async () => {
    await open();
    await fireEvent.press(screen.getByText('Open airplane mode'));
    expect(fx.openAirplaneSettings).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Go quiet first?')).toBeTruthy();
    expect(audio.log.created).toBe(0);
  });

  it('ZEN-Quiet-16 Do not ask again starts the audio and the sheet never shows again', async () => {
    await open();
    await fireEvent.press(screen.getByText('Do not ask again'));
    await settle(act);
    await loaded();
    expect(audio.log.plays).toBe(1);
    expect(useLinks.getState().quietOff).toBe(true);
    expect(fx.setDnd).not.toHaveBeenCalled();
    await act(async () => { setAudioForTests(null); });
    audio = fakeAudio(600);
    await open();
    expect(screen.queryByText('Go quiet first?')).toBeNull();
  });

  it('ZEN-Quiet-17 on iPhone and web nothing is asked and the audio starts', async () => {
    mockPhone.platform = 'other';
    await open();
    await loaded();
    expect(screen.queryByText('Go quiet first?')).toBeNull();
    expect(audio.log.plays).toBe(1);
  });

  it('ZEN-Quiet-18 with Do Not Disturb and airplane mode both on already there is nothing to offer', async () => {
    Object.assign(mockPhone, { dnd: true, airplane: true });
    await open();
    await loaded();
    expect(screen.queryByText('Go quiet first?')).toBeNull();
    expect(audio.log.plays).toBe(1);
  });
});

describe('Quiet Zen end', () => {
  const startQuiet = async () => {
    await open();
    await fireEvent.press(screen.getByText('Go quiet'));
    await settle(act);
    await loaded();
  };

  it('ZEN-Quiet-20 at the end it asks to turn notifications back on, and Turn back on puts Do Not Disturb off', async () => {
    await startQuiet();
    await finishSession();
    expect(await screen.findByText('Turn notifications back on?')).toBeTruthy();
    expect(screen.getByText('Keep quiet')).toBeTruthy();
    await fireEvent.press(screen.getByText('Turn back on'));
    expect(fx.setDnd).toHaveBeenLastCalledWith(false);
    expect(mockPhone.dnd).toBe(false);
    expect(quietMem.pending()).toBe(false);
  });

  it('ZEN-Quiet-21 Keep quiet leaves Do Not Disturb on and asks no more', async () => {
    await startQuiet();
    await finishSession();
    await fireEvent.press(await screen.findByText('Keep quiet'));
    expect(fx.setDnd).not.toHaveBeenCalledWith(false);
    expect(mockPhone.dnd).toBe(true);
    expect(quietMem.pending()).toBe(false);
  });

  it('ZEN-Quiet-22 nothing is asked at the end when Betterish turned nothing on', async () => {
    await open();
    await fireEvent.press(screen.getByText('Start without'));
    await settle(act);
    await loaded();
    await finishSession();
    expect(screen.getByText(/^Done\./)).toBeTruthy();
    expect(screen.queryByText('Turn notifications back on?')).toBeNull();
  });

  it('ZEN-Quiet-23 when airplane mode was switched on for the session the ask also has Open airplane mode', async () => {
    await open();
    await fireEvent.press(screen.getByText('Open airplane mode'));
    mockPhone.airplane = true;
    await act(async () => { mockPhone.back?.(); });
    await fireEvent.press(screen.getByText('Go quiet'));
    await settle(act);
    await loaded();
    await finishSession();
    expect(await screen.findByText('Turn notifications back on?')).toBeTruthy();
    expect(screen.getAllByText('Open airplane mode')).toHaveLength(1);
    await fireEvent.press(screen.getByText('Open airplane mode'));
    expect(fx.openAirplaneSettings).toHaveBeenCalledTimes(2);
  });

  it('ZEN-Quiet-24 the quiet ask comes first and the Tick Meditation question after it, never together', async () => {
    useHabits.getState().add({ short: 'x', time: 420, days: [true, true, true, true, true, true, true], pauseIn: [], counts: true, icon: 'Sun', name: 'Meditation' } as never);
    await startQuiet();
    await finishSession();
    expect(await screen.findByText('Turn notifications back on?')).toBeTruthy();
    expect(screen.queryByText('You finished a Zen session. Tick Meditation?')).toBeNull();
    await fireEvent.press(screen.getByText('Turn back on'));
    expect(await screen.findByText('You finished a Zen session. Tick Meditation?')).toBeTruthy();
    expect(screen.queryByText('Turn notifications back on?')).toBeNull();
  });

  it('ZEN-Quiet-25 leaving a session early still gives Do Not Disturb back, on the Zen list', async () => {
    await startQuiet();
    useZen.setState((d) => ({ ...d }));
    quietMem.note({ dndWasOff: true });
    const view = await renderScreen(<Meditate />);
    expect(await screen.findByText('Turn notifications back on?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Turn back on'));
    expect(fx.setDnd).toHaveBeenLastCalledWith(false);
    view.unmount();
  });
});
