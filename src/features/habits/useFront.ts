import { useCallback, useState } from 'react';
import type { View } from 'react-native';
import { measure, runOnJS, useAnimatedReaction, useAnimatedRef, useReducedMotion, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useWindowDimensions } from 'react-native';

import { usePageScroll } from '@/ui';

/** Far past the end of any road. */
const ALL = 1e6;
/** Scrolling this far, in px, asks again where the road is: something above it may have grown. */
const MEASURE_EVERY = 200;

/**
 * How far down a part the screen has shown, in px from its top. Things on it wait for `front` to pass
 * them, so they arrive as you scroll to them and not while they are off screen. It never goes back.
 * It is worked out on the UI thread while scrolling.
 * `top` is where the part starts on the page. `useZone` reads it.
 */
export function useFront(height: number): { ref: ReturnType<typeof useAnimatedRef<View>>; front: SharedValue<number>; onLaid: () => void; top: SharedValue<number> } {
  const page = usePageScroll();
  const reduce = useReducedMotion();
  const win = useWindowDimensions().height;
  const ref = useAnimatedRef<View>();
  // Alone, or with less motion, everything is there from the start.
  const front = useSharedValue(page && !reduce ? -1 : ALL);
  const laid = useSharedValue(0);
  /** Where the part starts on the page, from the last measure. */
  const top = useSharedValue(-1);
  /** The layout and the scroll at the last measure. */
  const seenLaid = useSharedValue(0);
  const seenAt = useSharedValue(0);
  useAnimatedReaction(() => (laid.value ? laid.value + (page ? page.y.value : 0) : -1), (now) => {
    if (now < 0) return;
    const y = page ? page.y.value : 0;
    // A measure makes the page lay itself out, so one per layout and per stretch of scrolling, not one per frame.
    if (seenLaid.value !== laid.value || Math.abs(y - seenAt.value) > MEASURE_EVERY) {
      const m = measure(ref);
      // No size to go by: show it all, never leave a stop waiting.
      if (!m || !m.height) { if (laid.value > 1) front.value = ALL; return; }
      seenLaid.value = laid.value;
      seenAt.value = y;
      top.value = m.pageY + y;
    }
    if (front.value >= ALL) return;
    const seen = win * 0.86 - (top.value - y);
    if (seen > front.value) front.value = seen >= height ? ALL : seen;
  }, [win, height]);
  const onLaid = useCallback(() => { laid.value += 1; }, [laid]);
  return { ref, front, onLaid, top };
}

/**
 * True while a stretch of the part, `from` to `to` px down it, is on the screen. Loops there rest the
 * moment it is gone: a phone spends power on them, and a browser runs unseen loops the slow way. React
 * hears about it only when the stretch comes or goes.
 */
export function useZone(top: SharedValue<number>, from: number, to: number): boolean {
  const page = usePageScroll();
  const win = useWindowDimensions().height;
  const [on, setOn] = useState(!page);
  useAnimatedReaction(() => {
    if (!page || top.value < 0) return !page;
    const y = top.value - page.y.value;
    return y + from < win && y + to > 0;
  }, (now, was) => { if (now !== was) runOnJS(setOn)(now); }, [page, win, from, to]);
  return on;
}
