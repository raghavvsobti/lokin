import { stat, useStat } from '@/lib/stats';
import { useNow } from '@/lib/time';

import './selectors';
import type { Mood } from './mood';

/**
 * The flame's mood right now. It follows the day's data (through the `flame.mood` stat) and the clock,
 * which moves it to shivering at 18:00 and to asleep at 23:00. Warm until the data loads.
 */
export function useMood(): Mood {
  const base = useStat('flame.mood');
  const at = useNow();
  try {
    return stat('flame.mood', undefined, at) ?? base ?? 'warm';
  } catch {
    return base ?? 'warm';
  }
}
