import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { mediaExists, uriOf, type MediaRef } from '@/lib/media';
import { muteForeground } from '@/lib/notify';
import { now } from '@/lib/time';
import { audio, type Interruption, type PlayerHandle, type PlayerStatus } from './audio';
import { creditHeard, isHeard, newHeard, type Heard } from '../manifest/logic';

type Opts = {
  /** The stored file. Null with `sample` means a demo entry with no sound. */
  media: MediaRef | null;
  sample?: boolean;
  /** Known length in seconds, used until the file reports its own. */
  secs: number;
  title: string;
  /** Zen plays with the screen off and mutes banner sounds. Others stop when the screen goes. */
  profile?: 'playback' | 'zen';
  autoPlay?: boolean;
  /** Ramp the volume over the first and last 5 seconds. */
  fade?: boolean;
  /** Whole seconds of real listening, flushed every 5 s, on pause, on leave and when the app goes to the background. */
  onCredit?: (secs: number, endMs: number) => void;
  /** Called once each time playback reaches the end. */
  onEnd?: () => void;
};

export type Phase = 'loading' | 'ready' | 'error' | 'missing' | 'sample';

export type Playback = {
  phase: Phase;
  playing: boolean;
  time: number;
  duration: number;
  /** True once 90 percent was played in real time. */
  heard: boolean;
  ended: boolean;
  /** Why it stopped by itself, if it did. It never resumes alone. */
  interrupted: Interruption | null;
  toggle: () => void;
  skip: (delta: number) => void;
  seek: (to: number) => void;
  retry: () => void;
};

const FADE = 5;
export const LOAD_ERROR_MS = 8000;
const FLUSH_MS = 5000;

/** Volume for a fade: up over the first 5 seconds, down over the last 5. */
export function fadeVolume(time: number, duration: number): number {
  if (duration <= 0) return 1;
  const k = Math.min(1, time / FADE, Math.max(0, duration - time) / FADE);
  return k * k * (3 - 2 * k);
}

/**
 * Plays one stored file through the audio controller. Credits only forward time heard in real time,
 * so a seek, a stall or a pause earns nothing. Leaving the screen stops playback and frees the player.
 */
export function usePlayback(o: Opts): Playback {
  const profile = o.profile ?? 'playback';
  const [phase, setPhase] = useState<Phase>(o.media ? 'loading' : o.sample ? 'sample' : 'missing');
  const [st, setSt] = useState({ playing: false, time: 0, duration: o.secs, ended: false, interrupted: null as Interruption | null, heard: false });
  const [attempt, setAttempt] = useState(0);
  const handle = useRef<PlayerHandle | null>(null);
  const opts = useRef(o);
  opts.current = o;
  const tracker = useRef<Heard>(newHeard());
  const flushed = useRef(0);
  const loaded = useRef(false);
  const duration = useRef(o.secs);

  const flush = useCallback(() => {
    const whole = Math.floor(tracker.current.credited - flushed.current);
    if (whole <= 0) return;
    flushed.current += whole;
    opts.current.onCredit?.(whole, now());
  }, []);

  const path = o.media?.path ?? null;

  useEffect(() => {
    tracker.current = newHeard();
    flushed.current = 0;
    loaded.current = false;
    setSt({ playing: false, time: 0, duration: opts.current.secs, ended: false, interrupted: null, heard: false });
    if (!path || !opts.current.media) {
      setPhase(opts.current.sample ? 'sample' : 'missing');
      return undefined;
    }
    setPhase('loading');
    let cancelled = false;
    let off: (() => void) | undefined;
    let wait: ReturnType<typeof setTimeout> | undefined;
    let flushTimer: ReturnType<typeof setInterval> | undefined;
    const ref = opts.current.media;

    void (async () => {
      let exists = false;
      try { exists = await mediaExists(ref); } catch { exists = false; }
      if (cancelled) return;
      if (!exists) { setPhase('missing'); return; }
      wait = setTimeout(() => { if (!loaded.current) setPhase('error'); }, LOAD_ERROR_MS);
      let h: PlayerHandle;
      try { h = await audio().open(uriOf(ref), profile, opts.current.title); } catch { if (!cancelled) setPhase('error'); return; }
      if (cancelled) { h.release(); return; }
      handle.current = h;
      let wasPlaying = false;
      off = h.subscribe((e) => {
        if (e.type === 'interrupted') { flush(); setSt((s) => ({ ...s, playing: false, interrupted: e.kind })); return; }
        if (e.type !== 'status') return;
        const s: PlayerStatus = e.status;
        if (s.isLoaded && !loaded.current) {
          loaded.current = true;
          clearTimeout(wait);
          setPhase('ready');
          if (opts.current.autoPlay) h.play();
        }
        const dur = s.duration > 0 ? s.duration : opts.current.secs;
        duration.current = dur;
        tracker.current = creditHeard(tracker.current, s.currentTime, now(), s.playing && !s.isBuffering);
        if (opts.current.fade && s.playing) h.setVolume(fadeVolume(s.currentTime, dur));
        if (wasPlaying && !s.playing) flush();
        wasPlaying = s.playing;
        const ended = s.didJustFinish;
        if (ended) { flush(); opts.current.onEnd?.(); }
        setSt((p) => ({
          playing: s.playing && !s.isBuffering,
          time: s.currentTime,
          duration: dur,
          ended: ended || (p.ended && !s.playing && s.currentTime >= dur - 0.3),
          interrupted: s.playing ? null : p.interrupted,
          heard: p.heard || isHeard(tracker.current, dur),
        }));
      });
      flushTimer = setInterval(flush, FLUSH_MS);
    })();

    return () => {
      cancelled = true;
      clearTimeout(wait);
      if (flushTimer) clearInterval(flushTimer);
      flush();
      off?.();
      handle.current?.release();
      handle.current = null;
    };
  }, [path, profile, attempt, flush]);

  // Zen mutes banner sounds while it plays.
  useEffect(() => {
    if (profile !== 'zen') return undefined;
    muteForeground('zen', st.playing);
    return () => muteForeground('zen', false);
  }, [profile, st.playing]);

  // Leaving the app: zen keeps playing and saves what it has, the others stop.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active') return;
      flush();
      if (profile !== 'zen') handle.current?.pause();
    });
    return () => sub?.remove();
  }, [flush, profile]);

  const toggle = useCallback(() => {
    const h = handle.current;
    if (!h || h.released) return;
    if (st.playing) { h.pause(); flush(); return; }
    if (duration.current > 0 && st.time >= duration.current - 0.3) {
      tracker.current = newHeard();
      flushed.current = 0;
      h.seekTo(0);
    }
    setSt((p) => ({ ...p, interrupted: null, ended: false }));
    h.play();
  }, [st.playing, st.time, flush]);

  const seek = useCallback((to: number) => {
    handle.current?.seekTo(Math.max(0, Math.min(duration.current || to, to)));
  }, []);

  const skip = useCallback((delta: number) => seek(st.time + delta), [seek, st.time]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { phase, ...st, toggle, skip, seek, retry };
}
