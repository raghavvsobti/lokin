/** A fake audio port and stored files for the GROW screen tests. */
import { File, Paths } from 'expo-file-system';
import { AudioController, setAudioForTests, type AudioPort, type Interruption, type PlayerStatus } from '../src/features/zen/audio';
import { importUri, type MediaRef } from '../src/lib/media';

export type FakeAudio = ReturnType<typeof fakeAudio>;

/** Install a controller over a fake device. Files "load" at once with the given length in seconds. */
export function fakeAudio(durationSecs = 120, opts: { loaded?: boolean } = {}) {
  const subs = new Set<(s: PlayerStatus) => void>();
  const focus = new Set<(e: Interruption) => void>();
  const log = { plays: 0, pauses: 0, removed: 0, created: 0, modes: [] as string[], lock: [] as boolean[] };
  let status: PlayerStatus = { playing: false, currentTime: 0, duration: durationSecs, isLoaded: opts.loaded ?? true, isBuffering: false, didJustFinish: false };
  const port: AudioPort = {
    createPlayer: () => {
      log.created += 1;
      return {
        play: () => { log.plays += 1; },
        pause: () => { log.pauses += 1; },
        seekTo: () => undefined,
        setVolume: () => undefined,
        setLockScreen: (on) => { log.lock.push(on); },
        remove: () => { log.removed += 1; },
        onStatus: (cb) => { subs.add(cb); cb(status); return () => subs.delete(cb); },
      };
    },
    setMode: async (p) => { log.modes.push(p); },
    micPermission: async () => 'granted',
    onInterruption: (cb) => { focus.add(cb); return () => focus.delete(cb); },
  };
  const controller = new AudioController(port);
  setAudioForTests(controller);
  return {
    log, controller,
    push: (s: Partial<PlayerStatus>) => { status = { ...status, ...s }; subs.forEach((fn) => fn(status)); },
    emit: (e: Interruption) => focus.forEach((fn) => fn(e)),
    setDuration: (d: number) => { status = { ...status, duration: d }; },
  };
}

/** A real file in the fake picker cache. */
export function cacheFile(name: string, bytes = 100): string {
  const f = new File(Paths.cache, name);
  f.create({ intermediates: true, overwrite: true });
  f.write(new Uint8Array(bytes));
  return f.uri;
}

/** A stored audio file under media/<feature>/. */
export async function storedAudio(feature: string, name = 'voice.m4a', bytes = 40): Promise<MediaRef> {
  const r = await importUri(cacheFile(`Seed/${name}`, bytes), { feature, kind: 'audio' });
  if (!r.ok) throw new Error(r.reason);
  return r.value;
}

/** Let pending promises and effects settle. */
export const settle = async (act: (fn: () => Promise<void>) => Promise<unknown>) => { await act(async () => { for (let i = 0; i < 8; i += 1) await Promise.resolve(); }); };
