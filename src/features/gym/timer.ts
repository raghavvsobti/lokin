import { useEffect, useRef, useState } from 'react';

import { doneHaptic } from '@/features/glow/parts';

/** Rest countdown between sets. Runs off a wall-clock end time, so it stays right if the app pauses. */
export function useRestTimer(seconds: number) {
  const [left, setLeft] = useState(seconds);
  const [endAt, setEndAt] = useState<number | null>(null);
  const fired = useRef(false);

  // A new default rest (changed in the plan) shows when the timer is idle.
  useEffect(() => { setLeft((l) => (endAt == null ? seconds : l)); }, [seconds]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (endAt == null) return;
    fired.current = false;
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      setLeft(s);
      if (s === 0 && !fired.current) {
        fired.current = true;
        doneHaptic();
        setEndAt(null);
        setLeft(seconds);
      }
    }, 250);
    return () => clearInterval(t);
  }, [endAt, seconds]);

  return {
    left,
    running: endAt != null,
    start: (s = seconds) => { setLeft(s); setEndAt(Date.now() + s * 1000); },
    pause: () => setEndAt(null),
    resume: () => setEndAt(Date.now() + left * 1000),
    skip: () => { setEndAt(null); setLeft(seconds); },
  };
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
