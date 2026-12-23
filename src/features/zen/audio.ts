/**
 * The one audio controller (GROW spec, Media section M-A). It owns the audio mode, the active player
 * and the recording, so only one of playback and recording runs. Focus loss, a call and unplugged
 * headphones pause and never resume by themselves. The device is reached through an `AudioPort`, so
 * tests use a fake and the web falls back to the page's own audio.
 */
import { Platform } from 'react-native';

import { now } from '@/lib/time';

export type PlayerStatus = { playing: boolean; currentTime: number; duration: number; isLoaded: boolean; isBuffering: boolean; didJustFinish: boolean };
export type Profile = 'playback' | 'zen' | 'recording';
/** A transient loss is a call or an assistant, a permanent one another app took over, noisy is unplugged headphones. */
export type Interruption = 'transient' | 'permanent' | 'noisy';

export type PlayerPort = {
  play(): void;
  pause(): void;
  seekTo(seconds: number): void | Promise<unknown>;
  setVolume(v: number): void;
  setLockScreen(on: boolean, title?: string): void;
  remove(): void;
  onStatus(cb: (s: PlayerStatus) => void): () => void;
};

export type AudioPort = {
  createPlayer(uri: string): PlayerPort;
  setMode(profile: Profile): Promise<void>;
  micPermission(): Promise<'granted' | 'denied' | 'blocked'>;
  /** Focus and noisy events the platform can report. A port may report none. */
  onInterruption(cb: (e: Interruption) => void): () => void;
};

/** What `expo-audio`'s recorder offers, so a screen can hand over its hook recorder. */
export type RecorderLike = { prepareToRecordAsync(): Promise<void>; record(): void; stop(): Promise<void>; readonly uri: string | null };

export type RecordingResult = { uri: string | null; secs: number; partial: boolean };

export type PlayerEvent =
  | { type: 'status'; status: PlayerStatus }
  | { type: 'interrupted'; kind: Interruption }
  | { type: 'released' };

export type PlayerHandle = {
  play(): void;
  pause(): void;
  seekTo(seconds: number): void;
  setVolume(v: number): void;
  subscribe(fn: (e: PlayerEvent) => void): () => void;
  /** Safe to call twice. */
  release(): void;
  readonly released: boolean;
};

const LOAD_WAIT_MS = 8000;

export class AudioController {
  private port: AudioPort;
  private current: { handle: PlayerHandle; kill: (kind?: Interruption) => void; pause: (kind: Interruption) => void } | null = null;
  private recording: { recorder: RecorderLike; startedAt: number } | null = null;
  private recordListeners = new Set<(r: RecordingResult) => void>();
  private off: (() => void) | null = null;
  private clock: () => number;

  constructor(port: AudioPort, clock: () => number = now) {
    this.port = port;
    this.clock = clock;
  }

  private listen(): void {
    this.off ??= this.port.onInterruption((e) => void this.interrupt(e));
  }

  /** Replace the device port (tests and the web). */
  setPort(port: AudioPort): void {
    this.release();
    this.off?.();
    this.off = null;
    this.port = port;
  }

  get isRecording(): boolean {
    return this.recording !== null;
  }

  /** Open a player. Anything that was playing stops first, and so does a recording (its partial is kept). */
  async open(uri: string, profile: Exclude<Profile, 'recording'> = 'playback', title = ''): Promise<PlayerHandle> {
    this.listen();
    if (this.recording) await this.stopRecording(true);
    this.release();
    await this.port.setMode(profile);
    const player = this.port.createPlayer(uri);
    const subs = new Set<(e: PlayerEvent) => void>();
    let released = false;
    let paused = true;
    let last: PlayerStatus | null = null;
    const emit = (e: PlayerEvent) => subs.forEach((fn) => fn(e));
    if (profile === 'zen') {
      try { player.setLockScreen(true, title); } catch { /* lock screen controls are optional */ }
    }
    const offStatus = player.onStatus((s) => {
      // A drop from playing to paused that we did not ask for is the system taking focus (a call, an assistant).
      if (last?.playing && !s.playing && !paused && !s.didJustFinish) {
        paused = true;
        emit({ type: 'interrupted', kind: 'transient' });
      }
      last = s;
      emit({ type: 'status', status: s });
    });
    const release = () => {
      if (released) return;
      released = true;
      offStatus();
      if (profile === 'zen') {
        try { player.setLockScreen(false); } catch { /* already released */ }
      }
      try { player.pause(); } catch { /* already released */ }
      try { player.remove(); } catch { /* already released */ }
      emit({ type: 'released' });
      subs.clear();
      if (this.current?.handle === handle) this.current = null;
    };
    const handle: PlayerHandle = {
      play: () => { if (!released) { paused = false; player.play(); } },
      pause: () => { if (!released) { paused = true; player.pause(); } },
      seekTo: (s) => { if (!released) void Promise.resolve(player.seekTo(s)).catch(() => undefined); },
      setVolume: (v) => { if (!released) player.setVolume(Math.max(0, Math.min(1, v))); },
      subscribe: (fn) => { subs.add(fn); return () => subs.delete(fn); },
      release,
      get released() { return released; },
    };
    this.current = {
      handle,
      kill: (kind) => { if (kind) emit({ type: 'interrupted', kind }); release(); },
      pause: (kind) => { if (!released) { paused = true; player.pause(); emit({ type: 'interrupted', kind }); } },
    };
    return handle;
  }

  /** An interruption from the platform. Playback pauses or stops, a recording stops and keeps its partial. */
  async interrupt(kind: Interruption): Promise<void> {
    if (this.recording) await this.stopRecording(true);
    if (!this.current) return;
    if (kind === 'permanent') this.current.kill('permanent');
    else this.current.pause(kind);
  }

  /** Stop and release the active player. Safe to call twice. */
  release(): void {
    this.current?.kill();
    this.current = null;
  }

  /** Start recording. Playback stops first. On any failure the playback profile is restored. */
  async startRecording(recorder: RecorderLike): Promise<{ ok: true } | { ok: false; reason: 'denied' | 'blocked' | 'failed' }> {
    this.listen();
    this.release();
    const perm = await this.port.micPermission();
    if (perm !== 'granted') return { ok: false, reason: perm };
    try {
      await this.port.setMode('recording');
      await recorder.prepareToRecordAsync();
      recorder.record();
      this.recording = { recorder, startedAt: this.clock() };
      return { ok: true };
    } catch {
      this.recording = null;
      await this.port.setMode('playback').catch(() => undefined);
      return { ok: false, reason: 'failed' };
    }
  }

  /** Stop recording. The playback profile always comes back. */
  async stopRecording(partial = false): Promise<RecordingResult | null> {
    const r = this.recording;
    if (!r) return null;
    this.recording = null;
    let result: RecordingResult = { uri: null, secs: 0, partial };
    try {
      await r.recorder.stop();
      result = { uri: r.recorder.uri, secs: Math.max(0, Math.round((this.clock() - r.startedAt) / 1000)), partial };
    } finally {
      await this.port.setMode('playback').catch(() => undefined);
    }
    if (partial) this.recordListeners.forEach((fn) => fn(result));
    return result;
  }

  /** Be told when a recording was cut short by a call or a focus loss. */
  onRecordingInterrupted(fn: (r: RecordingResult) => void): () => void {
    this.recordListeners.add(fn);
    return () => this.recordListeners.delete(fn);
  }

  /** Length of a file in seconds, or 0 when it cannot be read. The player it uses is always released. */
  async getDuration(uri: string): Promise<number> {
    const player = this.port.createPlayer(uri);
    try {
      return await new Promise<number>((resolve) => {
        let off: (() => void) | null = null;
        let done = false;
        const finish = (secs: number) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          off?.();
          resolve(secs);
        };
        const timer = setTimeout(() => finish(0), LOAD_WAIT_MS);
        off = player.onStatus((s) => {
          if (s.isLoaded && s.duration > 0) finish(s.duration);
        });
        if (done) off();
      });
    } finally {
      try { player.remove(); } catch { /* already released */ }
    }
  }
}

/* ---------- the device ---------- */

const NOOP_OFF = () => undefined;

type ExpoAudio = typeof import('expo-audio');

function expoPort(): AudioPort {
  // Loaded when first used, so a screen that never plays does not need the native module.
  const lib = (): ExpoAudio => require('expo-audio') as ExpoAudio;
  return {
    createPlayer(uri) {
      const p = lib().createAudioPlayer(uri);
      return {
        play: () => p.play(),
        pause: () => p.pause(),
        seekTo: (s) => p.seekTo(s),
        setVolume: (v) => { p.volume = v; },
        setLockScreen: (on, title) => {
          if (on) p.setActiveForLockScreen(true, { title: title ?? '', artist: 'Betterish' });
          else p.setActiveForLockScreen(false);
        },
        remove: () => p.remove(),
        onStatus: (cb) => {
          const sub = p.addListener('playbackStatusUpdate', (s) => cb({
            playing: s.playing, currentTime: s.currentTime, duration: s.duration, isLoaded: s.isLoaded, isBuffering: s.isBuffering, didJustFinish: s.didJustFinish,
          }));
          return () => sub.remove();
        },
      };
    },
    async setMode(profile) {
      if (Platform.OS === 'web') return;
      await lib().setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: profile === 'recording',
        shouldPlayInBackground: profile === 'zen',
        interruptionMode: 'doNotMix',
      });
    },
    async micPermission() {
      const res = await lib().requestRecordingPermissionsAsync();
      return res.granted ? 'granted' : res.canAskAgain === false ? 'blocked' : 'denied';
    },
    // expo-audio reports no focus events to JS. A pause we did not ask for is read from the status instead.
    onInterruption: () => NOOP_OFF,
  };
}

let shared: AudioController | null = null;

/** The app's audio controller. */
export function audio(): AudioController {
  shared ??= new AudioController(expoPort());
  return shared;
}

/** Replace the shared controller. Tests only. */
export function setAudioForTests(c: AudioController | null): void {
  shared?.release();
  shared = c;
}
