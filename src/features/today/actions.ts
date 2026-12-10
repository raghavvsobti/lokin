import type { Mode, Modes } from '@/features/habits/types';
import type { Day } from '@/lib/time';
import { useToday, type ModeEnd } from './store';

/** Day modes by day, for streak math in other features. */
export const modeDays = (): Modes => useToday.getState().modeDays;

/**
 * Cross-feature: set the day mode (Sick, Glow gym). With `end` the mode lasts until that choice,
 * with `until` until that day. Without either it keeps the current end choice.
 */
export function setMode(mode: Mode, opts: { end?: Exclude<ModeEnd, 'Pick a date'>; until?: Day } = {}): void {
  const s = useToday.getState();
  if (opts.until) s.setModeUntil(opts.until);
  else if (opts.end) s.setModeEnd(opts.end);
  useToday.getState().setMode(mode);
}
