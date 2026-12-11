import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

import { now } from '@/lib/time';
import { countAt } from './motion';
import { T, type TProps } from './text';

const DURATION = 500;

/**
 * A number that counts from the old value to the new one over 500 ms (ease out). The first draw and
 * reduce motion show the value at once. Screen readers hear only the final, formatted value.
 * `format` turns the in-between number into text (default: rounded whole number).
 */
export function CountUp({ value, format = (n) => String(Math.round(n)), duration = DURATION, ...text }: Omit<TProps, 'children'> & { value: number; format?: (n: number) => string; duration?: number }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const frame = useRef<ReturnType<typeof requestAnimationFrame> | undefined>(undefined);

  useEffect(() => {
    const start = now();
    const a = from.current;
    if (reduce || a === value) {
      from.current = value;
      setShown(value);
      return undefined;
    }
    const tick = () => {
      const t = (now() - start) / duration;
      const v = countAt(a, value, t);
      from.current = v;
      setShown(v);
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
  }, [value, reduce, duration]);

  return <T {...text} accessibilityLabel={text.accessibilityLabel ?? format(value)}>{format(shown)}</T>;
}
