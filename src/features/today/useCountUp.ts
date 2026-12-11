import { now } from '@/lib/time';
import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

/** The number, counting from the old value to the new one over `ms`. First render and reduced motion show the target at once. */
export function useCountUp(target: number, ms = 450): number {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (reduce || from.current === target) { from.current = target; setShown(target); return; }
    const start = from.current;
    const t0 = now();
    let raf = 0;
    const tick = () => {
      const k = Math.min(1, (now() - t0) / ms);
      setShown(Math.round(start + (target - start) * (1 - (1 - k) * (1 - k))));
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = target; };
  }, [target, ms, reduce]);
  return shown;
}
