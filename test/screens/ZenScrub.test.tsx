import * as router from 'expo-router';
import MeditatePlay from '@/app/MeditatePlay';
import { AudioController, setAudioForTests, type AudioPort, type PlayerStatus } from '@/features/zen/audio';
import { empty, useZen, type ZenSession } from '@/features/zen/store';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { advance, useTestClock } from '../clock';
import { cacheFile } from '../growAudio';
import { importUri } from '@/lib/media';
import { act, fireEvent, renderScreen, screen } from '../render';

jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setAudioModeAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: jest.fn(async () => undefined), deactivateKeepAwake: jest.fn(async () => undefined) }));
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => false, default: require('../reanimated-stub').default }));

function fakePort(duration: number) {
  const subs = new Set<(s: PlayerStatus) => void>();
  const seeks: number[] = [];
  let status: PlayerStatus = { playing: false, currentTime: 0, duration, isLoaded: true, isBuffering: false, didJustFinish: false };
  const port: AudioPort = {
    createPlayer: () => ({
      play: () => undefined, pause: () => undefined, setVolume: () => undefined, setLockScreen: () => undefined, remove: () => undefined,
      seekTo: (s) => { seeks.push(s); },
      onStatus: (cb) => { subs.add(cb); cb(status); return () => subs.delete(cb); },
    }),
    setMode: async () => undefined,
    micPermission: async () => 'granted',
    onInterruption: () => () => undefined,
  };
  return { port, seeks, push: (s: Partial<PlayerStatus>) => { status = { ...status, ...s }; subs.forEach((fn) => fn(status)); } };
}

const NOW = '2026-12-10T12:00';
const grant = (x: number) => ({ nativeEvent: { locationX: x, pageX: x } });
let fake: ReturnType<typeof fakePort>;

async function open() {
  const f = await importUri(cacheFile('Seed/calm.mp3', 40), { feature: 'zen', kind: 'audio' });
  if (!f.ok) throw new Error(f.reason);
  const s = create<ZenSession>({ id: 'z1', name: 'Morning calm', kind: 'Morning', secs: 600, fade: false, loop: false, media: f.value, legacyUri: null, missing: false, origin: 'calm.mp3', bytes: 40, lastPlayedAt: null, sample: false } as never);
  useZen.setState({ ...empty(), sessions: [s] });
  (router.useLocalSearchParams as jest.Mock).mockReturnValue({ id: 'z1' });
  await renderScreen(<MeditatePlay />);
  await act(async () => { for (let i = 0; i < 8; i += 1) await Promise.resolve(); });
  await act(async () => { fake.push({}); });
  const track = screen.getByTestId('scrubber-track');
  await fireEvent(track, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 44 } } });
  return track;
}

beforeEach(() => {
  registry.resetAll();
  useTestClock(NOW);
  fake = fakePort(600);
  setAudioForTests(new AudioController(fake.port));
});
afterEach(() => setAudioForTests(null));

describe('ZEN-Scrub MeditatePlay seek bar', () => {
  it('ZEN-Scrub-01 the player has a seek bar with the time played and the time left, between the orb and the buttons', async () => {
    await open();
    expect(screen.getByRole('adjustable')).toBeTruthy();
    expect(screen.getByText('0:00')).toBeTruthy();
    expect(screen.getByText('-10:00')).toBeTruthy();
    expect(screen.getByLabelText('Back 15 seconds')).toBeTruthy();
    expect(screen.getByLabelText('Forward 15 seconds')).toBeTruthy();
  });

  it('ZEN-Scrub-02 dragging does not move the player, releasing seeks it', async () => {
    const track = await open();
    await fireEvent(track, 'responderGrant', grant(150));
    await fireEvent(track, 'responderMove', grant(225));
    expect(fake.seeks).toEqual([]);
    expect(screen.getByText('7:30')).toBeTruthy();
    await fireEvent(track, 'responderRelease', grant(225));
    expect(fake.seeks).toEqual([450]);
  });

  it('ZEN-Scrub-03 the bar follows the playing time', async () => {
    await open();
    advance(1000);
    await act(async () => { fake.push({ playing: true, currentTime: 65 }); });
    expect(screen.getByText('1:05')).toBeTruthy();
    expect(screen.getByText('-8:55')).toBeTruthy();
  });

  it('ZEN-Scrub-04 a seek earns no listened credit, only the seconds heard before and after count', async () => {
    const track = await open();
    await act(async () => { fake.push({ playing: true, currentTime: 0 }); });
    advance(10_000);
    await act(async () => { fake.push({ playing: true, currentTime: 10 }); });
    await fireEvent(track, 'responderGrant', grant(150));
    await fireEvent(track, 'responderRelease', grant(150));
    expect(fake.seeks).toEqual([300]);
    advance(200);
    await act(async () => { fake.push({ playing: true, currentTime: 300 }); });
    advance(5000);
    await act(async () => { fake.push({ playing: true, currentTime: 305 }); });
    await act(async () => { fake.push({ playing: false, currentTime: 305 }); });
    const today = useZen.getState().log.find((l) => l.day === '2026-12-10')?.secs ?? 0;
    expect(today).toBeGreaterThanOrEqual(15);
    expect(today).toBeLessThan(16);
  });

  it('ZEN-Scrub-05 the minus and plus 15 buttons still seek 15 seconds', async () => {
    await open();
    await act(async () => { fake.push({ playing: true, currentTime: 100 }); });
    await fireEvent.press(screen.getByLabelText('Forward 15 seconds'));
    await fireEvent.press(screen.getByLabelText('Back 15 seconds'));
    expect(fake.seeks).toEqual([115, 85]);
  });
});
