import fs from 'node:fs';
import path from 'node:path';
import { AudioController, type AudioPort, type Interruption, type PlayerEvent, type PlayerStatus, type Profile, type RecorderLike } from '../audio';

type FakePlayer = { uri: string; playing: boolean; removed: number; paused: number; lock: boolean[]; volume: number; push(s: Partial<PlayerStatus>): void };

const idle: PlayerStatus = { playing: false, currentTime: 0, duration: 600, isLoaded: true, isBuffering: false, didJustFinish: false };

function fake(opts: { mic?: 'granted' | 'denied' | 'blocked'; failMode?: Profile } = {}) {
  const players: FakePlayer[] = [];
  const modes: Profile[] = [];
  const listeners = new Set<(e: Interruption) => void>();
  const events: string[] = [];
  const port: AudioPort = {
    createPlayer(uri) {
      const subs = new Set<(s: PlayerStatus) => void>();
      let status = { ...idle };
      const p: FakePlayer = {
        uri, playing: false, removed: 0, paused: 0, lock: [], volume: 1,
        push: (s) => { status = { ...status, ...s }; subs.forEach((fn) => fn(status)); },
      };
      players.push(p);
      return {
        play: () => { p.playing = true; events.push('play'); },
        pause: () => { p.playing = false; p.paused += 1; },
        seekTo: () => undefined,
        setVolume: (v) => { p.volume = v; },
        setLockScreen: (on) => { p.lock.push(on); },
        remove: () => { p.removed += 1; },
        onStatus: (cb) => { subs.add(cb); cb(status); return () => subs.delete(cb); },
      };
    },
    async setMode(profile) {
      if (opts.failMode === profile) throw new Error('mode');
      modes.push(profile);
      events.push(`mode:${profile}`);
    },
    micPermission: async () => opts.mic ?? 'granted',
    onInterruption: (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
  };
  return { port, players, modes, events, emit: (e: Interruption) => listeners.forEach((fn) => fn(e)) };
}

const recorder = (over: Partial<RecorderLike> = {}): RecorderLike & { stops: number } => {
  const r = { stops: 0, uri: 'file:///cache/rec.m4a', prepareToRecordAsync: async () => undefined, record: () => undefined, stop: async () => { r.stops += 1; }, ...over };
  return r;
};

describe('audio controller', () => {
  it('GROW-Audio-01 starting a recording stops playback first', async () => {
    const f = fake();
    const c = new AudioController(f.port);
    const h = await c.open('file:///a.mp3');
    h.play();
    expect(f.players[0].playing).toBe(true);
    const res = await c.startRecording(recorder());
    expect(res.ok).toBe(true);
    expect(h.released).toBe(true);
    expect(f.players[0].playing).toBe(false);
    expect(f.events.indexOf('mode:recording')).toBeGreaterThan(f.events.lastIndexOf('play'));
  });

  it('GROW-Audio-01 starting playback stops a recording and keeps its partial', async () => {
    const f = fake();
    const c = new AudioController(f.port);
    const rec = recorder();
    await c.startRecording(rec);
    const partial: unknown[] = [];
    c.onRecordingInterrupted((r) => partial.push(r));
    await c.open('file:///a.mp3');
    expect(rec.stops).toBe(1);
    expect(partial).toHaveLength(1);
    expect(c.isRecording).toBe(false);
  });

  it('GROW-Audio-02 a recording that fails to start puts the playback profile back', async () => {
    const f = fake();
    const c = new AudioController(f.port);
    const res = await c.startRecording(recorder({ prepareToRecordAsync: async () => { throw new Error('busy'); } }));
    expect(res).toEqual({ ok: false, reason: 'failed' });
    expect(f.modes.slice(-1)[0]).toBe('playback');
    expect(c.isRecording).toBe(false);
  });

  it('GROW-ManifestAdd-10 a denied or blocked microphone is reported, nothing records', async () => {
    const denied = new AudioController(fake({ mic: 'denied' }).port);
    const blocked = new AudioController(fake({ mic: 'blocked' }).port);
    expect(await denied.startRecording(recorder())).toEqual({ ok: false, reason: 'denied' });
    expect(await blocked.startRecording(recorder())).toEqual({ ok: false, reason: 'blocked' });
  });

  it('GROW-Audio-03 a transient loss pauses, tells listeners, and focus gain does not resume', async () => {
    const f = fake();
    const c = new AudioController(f.port);
    const h = await c.open('file:///a.mp3', 'zen', 'Calm');
    const seen: PlayerEvent['type'][] = [];
    h.subscribe((e) => seen.push(e.type));
    h.play();
    await c.interrupt('transient');
    expect(f.players[0].playing).toBe(false);
    expect(seen).toContain('interrupted');
    f.emit('transient');
    expect(f.players[0].playing).toBe(false);
    expect(h.released).toBe(false);
  });

  it('GROW-Audio-03 a pause the system made is read from the status and is not resumed', async () => {
    const f = fake();
    const c = new AudioController(f.port);
    const h = await c.open('file:///a.mp3');
    const kinds: string[] = [];
    h.subscribe((e) => e.type === 'interrupted' && kinds.push(e.kind));
    h.play();
    f.players[0].push({ playing: true, currentTime: 5 });
    f.players[0].push({ playing: false, currentTime: 5 });
    expect(kinds).toEqual(['transient']);
    h.pause();
    f.players[0].push({ playing: false });
    expect(kinds).toEqual(['transient']);
  });

  it('GROW-Audio-04 a permanent loss stops, releases the player and clears the lock screen', async () => {
    const f = fake();
    const c = new AudioController(f.port);
    const h = await c.open('file:///a.mp3', 'zen', 'Calm');
    h.play();
    await c.interrupt('permanent');
    expect(h.released).toBe(true);
    expect(f.players[0].removed).toBe(1);
    expect(f.players[0].lock).toEqual([true, false]);
  });

  it('GROW-Audio-05 unplugged headphones pause and never resume on reconnect', async () => {
    const f = fake();
    const c = new AudioController(f.port);
    const h = await c.open('file:///a.mp3');
    h.play();
    f.emit('noisy');
    await Promise.resolve();
    expect(f.players[0].playing).toBe(false);
    expect(h.released).toBe(false);
  });

  it('GROW-Audio-06 a call during recording stops it and keeps the partial', async () => {
    const f = fake();
    const c = new AudioController(f.port);
    const kept: { uri: string | null; partial: boolean }[] = [];
    c.onRecordingInterrupted((r) => kept.push(r));
    await c.startRecording(recorder());
    f.emit('transient');
    await new Promise((r) => setTimeout(r, 0));
    expect(kept).toEqual([{ uri: 'file:///cache/rec.m4a', secs: expect.any(Number), partial: true }]);
    expect(f.modes.slice(-1)[0]).toBe('playback');
  });

  it('GROW-Audio-07 getDuration reads a length and leaves no player behind, twice', async () => {
    const f = fake();
    const c = new AudioController(f.port);
    expect(await c.getDuration('file:///a.mp3')).toBe(600);
    expect(await c.getDuration('file:///b.mp3')).toBe(600);
    expect(f.players.map((p) => p.removed)).toEqual([1, 1]);
  });

  it('GROW-MeditateAdd-07 a file whose length never loads gives 0 after 8 seconds and still releases the player', async () => {
    jest.useFakeTimers();
    const f = fake();
    const c = new AudioController({ ...f.port, createPlayer: (u) => { const p = f.port.createPlayer(u); return { ...p, onStatus: () => () => undefined }; } });
    const pending = c.getDuration('file:///bad.mp3');
    jest.advanceTimersByTime(8000);
    expect(await pending).toBe(0);
    expect(f.players[0].removed).toBe(1);
  });

  it('GROW-Audio-08 releasing twice, and unmounting twice, is a no-op', async () => {
    const f = fake();
    const c = new AudioController(f.port);
    const h = await c.open('file:///a.mp3', 'zen');
    h.release();
    expect(() => { h.release(); c.release(); c.release(); }).not.toThrow();
    expect(f.players[0].removed).toBe(1);
  });

  it('GROW-Audio-08 opening a second player releases the first', async () => {
    const f = fake();
    const c = new AudioController(f.port);
    const a = await c.open('file:///a.mp3');
    await c.open('file:///b.mp3');
    expect(a.released).toBe(true);
    expect(f.players[0].removed).toBe(1);
  });
});

describe('audio app config', () => {
  const app = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../../app.json'), 'utf8')) as {
    expo: { android: { permissions: string[] }; plugins: (string | [string, Record<string, unknown>])[] };
  };

  it('GROW-Audio-10 app.json has both foreground service permissions and the audio plugin background option', () => {
    expect(app.expo.android.permissions).toEqual(expect.arrayContaining(['FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_MEDIA_PLAYBACK']));
    const plugin = app.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'expo-audio') as [string, { enableBackgroundPlayback: boolean }] | undefined;
    expect(plugin?.[1].enableBackgroundPlayback).toBe(true);
  });
});
