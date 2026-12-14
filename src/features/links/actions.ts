import { tickHabit } from '@/features/habits/actions';
import { stat } from '@/lib/stats';
import { dayKey } from '@/lib/time';
import { toast } from '@/ui';

import { tickedText } from './logic';
import { useLinks } from './store';
import './selectors';

/** "Tick it": ticks the habit for today and says so. Only ever runs from a button the person pressed. */
export function tickLinked(id: string, name: string): void {
  const day = dayKey();
  tickHabit(id, day);
  const lit = stat('habits.litDays', { from: day, to: day })?.includes(day) ?? false;
  toast(tickedText(name, lit));
}

/** "Not now": ask about this habit again tomorrow, not today. */
export function notNow(id: string): void {
  useLinks.getState().later(id, dayKey());
}

/** A Zen session just finished. Remember it so the question can come up even for a short session. */
export function zenEnded(): void {
  useLinks.getState().zenEnded(dayKey());
}

/** True when a habit linked to `link` waits for an answer. */
export function hasPending(link: 'zen' | 'gym'): boolean {
  return (stat('links.pending') ?? []).some((h) => h.link === link);
}
