import { useRef, useState } from 'react';
import { View, type AccessibilityActionEvent, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';

import { useTheme } from '@/theme';
import { T } from './text';

const STEP = 15;
const TOUCH = 44;
const THUMB = 28;
const TRACK = 6;

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** `1:05`, or `1:02:05` past an hour. */
export function clockText(sec: number): string {
  const s = Math.max(0, Math.round(Number.isFinite(sec) ? sec : 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

/** `-3:20`, the time left. */
export const remainingText = (duration: number, time: number): string => `-${clockText(Math.max(0, duration - time))}`;

/** `1 minute 5 seconds`, for screen readers. */
export function spokenClock(sec: number): string {
  const s = Math.max(0, Math.round(Number.isFinite(sec) ? sec : 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const part = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
  return [h ? part(h, 'hour') : '', m ? part(m, 'minute') : '', r || (!h && !m) ? part(r, 'second') : ''].filter(Boolean).join(' ');
}

export type ScrubberProps = {
  /** Seconds played. */
  time: number;
  /** Seconds in all. */
  duration: number;
  /** Called with the new position on release or tap, never while dragging. */
  onSeek: (sec: number) => void;
  onScrubStart?: () => void;
  onScrubEnd?: () => void;
};

/**
 * A seek bar for audio and video. Elapsed time sits on the left, time left on the right. Touch anywhere
 * on the track and drag: the time under the thumb shows while you drag and the player moves once, on release.
 * Screen readers get an adjustable value that moves 15 seconds. It has no motion of its own.
 */
export function Scrubber({ time, duration, onSeek, onScrubStart, onScrubEnd }: ScrubberProps) {
  const { c } = useTheme();
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const last = useRef(0);
  const live = useRef({ width, duration });
  live.current = { width, duration };

  const at = (e: GestureResponderEvent) => {
    const { width: w, duration: d } = live.current;
    last.current = w > 0 ? clamp((e.nativeEvent.locationX / w) * d, 0, d) : live.current.duration > 0 ? clamp(time, 0, d) : 0;
    return last.current;
  };
  const canSeek = () => live.current.duration > 0;

  const shown = drag ?? clamp(time, 0, Math.max(duration, 0));
  const frac = duration > 0 ? clamp(shown / duration, 0, 1) : 0;
  const thumbX = clamp(frac * width - THUMB / 2, 0, Math.max(0, width - THUMB));
  const dragging = drag !== null;
  const safeDur = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const safeNow = Number.isFinite(time) ? clamp(time, 0, safeDur) : 0;

  const step = (e: AccessibilityActionEvent) => {
    if (!(duration > 0)) return;
    const dir = e.nativeEvent.actionName === 'increment' ? 1 : e.nativeEvent.actionName === 'decrement' ? -1 : 0;
    if (dir) onSeek(clamp(time + dir * STEP, 0, duration));
  };

  return (
    <View style={{ alignSelf: 'stretch' }}>
      <View
        testID="scrubber-track"
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Seek"
        accessibilityValue={{ min: 0, max: safeDur, now: safeNow, text: `${spokenClock(time)} of ${spokenClock(duration)}` }}
        accessibilityActions={[{ name: 'increment', label: 'Forward 15 seconds' }, { name: 'decrement', label: 'Back 15 seconds' }]}
        onAccessibilityAction={step}
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={canSeek}
        onMoveShouldSetResponder={canSeek}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => { if (!canSeek()) return; onScrubStart?.(); setDrag(at(e)); }}
        onResponderMove={(e) => { if (live.current.duration > 0) setDrag(at(e)); }}
        onResponderRelease={() => {
          if (!canSeek()) return;
          const to = last.current;
          setDrag(null);
          onSeek(to);
          onScrubEnd?.();
        }}
        onResponderTerminate={() => { setDrag(null); onScrubEnd?.(); }}
        style={{ height: TOUCH, justifyContent: 'center' }}
      >
        <View pointerEvents="none" style={{ height: TRACK, borderRadius: TRACK / 2, backgroundColor: c.fill, overflow: 'hidden' }}>
          <View style={{ width: `${frac * 100}%`, height: TRACK, backgroundColor: c.tint }} />
        </View>
        <View
          pointerEvents="none"
          testID="scrubber-thumb"
          style={{ position: 'absolute', left: thumbX, top: (TOUCH - THUMB) / 2, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: c.ink, borderWidth: 3, borderColor: c.card }}
        />
      </View>
      <View pointerEvents="none" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T size={14} lh={19} w={dragging ? 700 : 400} color={dragging ? 'ink' : 'sub'}>{clockText(shown)}</T>
        <T size={14} lh={19} color="sub">{remainingText(duration, shown)}</T>
      </View>
    </View>
  );
}
