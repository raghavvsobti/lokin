import { File, Paths } from 'expo-file-system';
import { AppState } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { advance, useTestClock } from '../../../../test/clock';
import { importUri, type MediaRef } from '@/lib/media';
import { AudioController, setAudioForTests, type AudioPort, type Interruption, type PlayerStatus } from '../audio';
import { usePlayback } from '../playback';

const idle: PlayerStatus = { playing: false, currentTime: 0, duration: 600, isLoaded: true, isBuffering: false, didJustFinish: false };

function fakePort() {
  const subs = new Set<(s: PlayerStatus) => void>();
  const focus = new Set<(e: Interruption) => void>();
  const log = { plays: 0, pauses: 0, removed: 0 };
  let status = { ...idle };
  const port: AudioPort = {
    createPlayer: () => ({
      play: () => { log.plays += 1; },
      pause: () => { log.pauses += 1; },
      seekTo: () => undefined,
      setVolume: () => undefined,
      setLockScreen: () => undefined,
      remove: () => { log.removed += 1; },
      onStatus: (cb) => { subs.add(cb); cb(status); return () => subs.delete(cb); },
    }),
    setMode: async () => undefined,
    micPermission: async () => 'granted',
    onInterruption: (cb) => { focus.add(cb); return () => focus.delete(cb); },
  };
  return {
    port, log,
    push: (s: Partial<PlayerStatus>) => { status = { ...status, ...s }; subs.forEach((fn) => fn(status)); },
    emit: (e: Interruption) => focus.forEach((fn) => fn(e)),
  };
}

async function ref(): Promise<MediaRef> {
  const f = new File(Paths.cache, 'Doc/calm.mp3');
  f.create({ intermediates: true });
  f.write(new Uint8Array(50));
  const r = await importUri(f.uri, { feature: 'zen', kind: 'audio' });
  if (!r.ok) throw new Error(r.reason);
  return r.value;
}

const tick = () => act(async () => { for (let i = 0; i < 6; i += 1) await Promise.resolve(); });

async function setup(opts: { autoPlay?: boolean; profile?: 'zen' | 'playback' } = {}) {
  useTestClock('2026-12-10T12:00');
  const fake = fakePort();
  setAudioForTests(new AudioController(fake.port));
  const credits: number[] = [];
  const media = await ref();
  const hook = await renderHook(() => usePlayback({ media, secs: 600, title: 'Calm', profile: opts.profile ?? 'zen', onCredit: (s) => credits.push(s), ...opts }));
  await tick();
  const play = async (t: number, seconds: number, extra: Partial<PlayerStatus> = {}) => {
    advance(seconds * 1000);
    await act(async () => { fake.push({ playing: true, currentTime: t, ...extra }); });
  };
  return { fake, credits, hook, play };
}

afterEach(() => setAudioForTests(null));

describe('GROW playback credit', () => {
  it('GROW-MeditatePlay-02 playing 10 seconds and seeking 15 ahead credits 10, not 25', async () => {
    const { fake, credits, hook, play } = await setup();
    await play(0, 0);
    await play(10, 10);
    await play(25, 0.2);
    await act(async () => { fake.push({ playing: false, currentTime: 25 }); });
    expect(credits.reduce((a, b) => a + b, 0)).toBe(10);
    expect(hook.result.current.heard).toBe(false);
  });

  it('GROW-MeditatePlay-03 five seconds of buffering while playing is true credit none of the stalled seconds', async () => {
    const { credits, hook, play } = await setup();
    await play(0, 0);
    await play(3, 3);
    for (let i = 1; i <= 5; i += 1) await play(3 + i, 1, { isBuffering: true });
    await act(async () => { hook.unmount(); });
    expect(credits.reduce((a, b) => a + b, 0)).toBe(3);
  });

  it('GROW-MeditatePlay-04 a call pauses, saves the seconds so far, and gaining focus does not resume', async () => {
    const { fake, credits, hook, play } = await setup();
    await play(0, 0);
    await play(7, 7);
    const plays = fake.log.plays;
    await act(async () => { fake.emit('transient'); });
    expect(hook.result.current.interrupted).toBe('transient');
    expect(hook.result.current.playing).toBe(false);
    expect(credits.reduce((a, b) => a + b, 0)).toBe(7);
    await act(async () => { fake.push({ playing: false, currentTime: 7 }); });
    expect(fake.log.plays).toBe(plays);
    expect(hook.result.current.playing).toBe(false);
  });

  it('GROW-MeditatePlay-05 another app taking over for good stops playback and frees the player', async () => {
    const { fake, hook, play } = await setup();
    await play(0, 0);
    await play(3, 3);
    await act(async () => { fake.emit('permanent'); });
    expect(hook.result.current.interrupted).toBe('permanent');
    expect(hook.result.current.playing).toBe(false);
    expect(fake.log.removed).toBeGreaterThan(0);
  });

  it('GROW-MeditatePlay-06 unplugging headphones pauses and does not resume', async () => {
    const { fake, hook, play } = await setup();
    await play(0, 0);
    await play(4, 4);
    const plays = fake.log.plays;
    await act(async () => { fake.emit('noisy'); });
    expect(hook.result.current.interrupted).toBe('noisy');
    expect(hook.result.current.playing).toBe(false);
    expect(fake.log.pauses).toBeGreaterThan(0);
    expect(fake.log.plays).toBe(plays);
  });

  it('GROW-MeditatePlay-08 going to the background saves the pending seconds and zen keeps playing', async () => {
    let change: ((s: string) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => { change = fn; return { remove: () => undefined }; }) as never);
    const { fake, credits, play } = await setup();
    await play(0, 0);
    await play(3, 3);
    expect(credits).toEqual([]);
    const pauses = fake.log.pauses;
    await act(async () => { change?.('background'); });
    expect(credits.reduce((a, b) => a + b, 0)).toBe(3);
    expect(fake.log.pauses).toBe(pauses);
  });
});
