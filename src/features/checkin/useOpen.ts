import { useStat } from '@/lib/stats';
import { minOf, useDayKey, useNow } from '@/lib/time';

import { dayOf, open, openLine, week, type Question } from './logic';
import { useCheckin } from './store';

/** The check-in for rows on Today and Glow. */
export const BOWL = '<path d="M3.5 11h17a8.5 8.5 0 01-17 0zM9 7.5c0-1.500 1-2 1-3.500M14 7.5c0-1.500 1-2 1-3.500" fill="none"/>';

/** What is open now (only what makes sense by this hour), and a short line about it. */
export function useCheckinNow(): { left: Question[]; line: string; junk: number } {
  const day = useDayKey();
  const now = useNow();
  const s = useCheckin();
  const meds = (useStat('medicine.scheduled')?.length ?? 0) > 0;
  const left = open(dayOf(s.days, day), s, minOf(now), meds);
  const w = week(s.days, day);
  return { left, line: left.length ? openLine(left) : 'All caught up', junk: w.junk };
}
