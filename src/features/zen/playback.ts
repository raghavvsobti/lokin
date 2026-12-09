import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

type Opts = {
  /** Local file on the phone. Null for seeded sample audio, which is timed instead of played. */
  uri: string | null;
  /** Known length in seconds (used until the file reports its own). */
  secs: number;
  title: string;
  autoPlay?: boolean;
  /** Keep playing with the screen off and show lock screen controls. */
  background?: boolean;
  /** Ramp the volume over the first and last 5 seconds. */
  fade?: boolean;
  /** Called once each time playback reaches the end. */
  onEnd?: () => void;
};

export type Playback = {
  playing: boolean;
  time: number;
  duration: number;
  /** True for sample entries with no file behind them. */
  simulated: boolean;
  toggle: () => void;
  skip: (delta: number) => void;
};

const FADE = 5;

/**
 * Plays a local audio file with expo-audio. Seeded sample entries have no file,
 * so they run a timer with the same controls so the screen still works on day one.
 */
export function usePlayback({ uri, secs, title, autoPlay, background, fade, onEnd }: Opts): Playback {
  const player = useAudioPlayer(uri ?? null);
  const status = useAudioPlayerStatus(player);
  const real = !!uri;

  const [simT, setSimT] = useState(0);
  const [simOn, setSimOn] = useState(false);
  const endRef = useRef(onEnd);
  useEffect(() => { endRef.current = onEnd; }, [onEnd]);
  const started = useRef(false);

  const duration = real ? (status.duration > 0 ? status.duration : secs) : secs;
  const time = real ? status.currentTime : simT;
  const playing = real ? status.playing : simOn;

  // Audio session: play in silent mode, and in the background when asked.
  useEffect(() => {
    if (!real || Platform.OS === 'web') return;
    setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: !!background, interruptionMode: background ? 'doNotMix' : 'mixWithOthers' }).catch(() => {});
    if (background) {
      try { player.setActiveForLockScreen(true, { title, artist: 'lokin' }); } catch { /* lock screen controls are optional */ }
      return () => { try { player.setActiveForLockScreen(false); } catch { /* player already released */ } };
    }
  }, [real, background, player, title]);

  // Auto play once the file is ready (or at once for timed samples).
  useEffect(() => {
    if (!autoPlay || started.current) return;
    if (real && status.isLoaded) { started.current = true; player.play(); }
    if (!real) { started.current = true; setSimOn(true); }
  }, [autoPlay, real, status.isLoaded, player]);

  // Real file reached the end.
  useEffect(() => {
    if (real && status.didJustFinish) endRef.current?.();
  }, [real, status.didJustFinish]);

  // Timed sample.
  useEffect(() => {
    if (real || !simOn) return;
    if (simT >= secs) {
      setSimOn(false);
      endRef.current?.();
      return;
    }
    const id = setTimeout(() => setSimT((t) => Math.min(secs, t + 1)), 1000);
    return () => clearTimeout(id);
  }, [real, simOn, simT, secs]);

  // Fade in and out.
  useEffect(() => {
    if (!real) return;
    if (!fade) { player.volume = 1; return; }
    const v = Math.min(1, time / FADE, Math.max(0, duration - time) / FADE);
    player.volume = Math.max(0.05, v);
  }, [real, fade, time, duration, player]);

  const toggle = useCallback(() => {
    if (real) {
      if (status.playing) { player.pause(); return; }
      if (duration > 0 && status.currentTime >= duration - 0.3) player.seekTo(0).then(() => player.play()).catch(() => {});
      else player.play();
      return;
    }
    if (simOn) { setSimOn(false); return; }
    if (simT >= secs) setSimT(0);
    setSimOn(true);
  }, [real, status.playing, status.currentTime, duration, player, simOn, simT, secs]);

  const skip = useCallback((delta: number) => {
    const to = Math.max(0, Math.min(duration, time + delta));
    if (real) player.seekTo(to).catch(() => {});
    else setSimT(Math.floor(to));
  }, [real, duration, time, player]);

  return { playing, time, duration, simulated: !real, toggle, skip };
}

/** Reads the length of a local audio file once it loads. 0 until known. */
export function useAudioLength(uri: string | null): number {
  const player = useAudioPlayer(uri ?? null);
  const status = useAudioPlayerStatus(player);
  return uri && status.duration > 0 ? status.duration : 0;
}
