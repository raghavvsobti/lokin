import type { Min } from '@/lib/time';

import type { Habit, HabitLink } from './types';

/** A habit with no end time runs this long. */
export const DEFAULT_SPAN: Min = 30 as Min;

/** When the habit ends. Never before it starts, never past midnight. */
export function endOf(h: Pick<Habit, 'time' | 'end'>): Min {
  const end = h.end ?? h.time + DEFAULT_SPAN;
  return Math.min(24 * 60 - 1, Math.max(end, h.time + 1)) as Min;
}

/** Minutes from start to end. */
export const spanOf = (h: Pick<Habit, 'time' | 'end'>): number => endOf(h) - h.time;

const ZEN = /\b(meditat\w*|zen|dhyan\w*|mindful\w*|breath\w*)\b/i;
const GYM = /\b(gym|workout|work out|lift\w*|weights?)\b/i;

/** What can finish this habit. The person's own choice wins; with none, the name decides. */
export function linkOf(h: Pick<Habit, 'name' | 'link'>): HabitLink | null {
  if (h.link !== undefined) return h.link;
  if (ZEN.test(h.name)) return 'zen';
  if (GYM.test(h.name)) return 'gym';
  return null;
}

/** An optional stop whose time went by is not missed. It waits like any later one. */
export function easePhases(p: Map<string, Phase>, optional: ReadonlySet<string>): Map<string, Phase> {
  if (!optional.size) return p;
  return new Map([...p].map(([id, x]) => [id, x === 'missed' && optional.has(id) ? 'later' : x]));
}

/** The small line under a stop, with "Optional today" in front when it is free to leave open. */
export const withOptional = (free: boolean, extra?: string): string | undefined => (free ? ['Optional today', extra].filter(Boolean).join(', ') : extra);

/** Where a habit stands on the day's line. */
export type Phase = 'done' | 'missed' | 'now' | 'next' | 'later';

/**
 * done: ticked. missed: ended and not ticked. now: between start and end.
 * next: the first one still to start. later: the rest.
 */
export function phases(habits: readonly Pick<Habit, 'id' | 'time' | 'end'>[], done: ReadonlySet<string>, nowMin: number): Map<string, Phase> {
  const out = new Map<string, Phase>();
  let nextTaken = false;
  for (const h of [...habits].sort((a, b) => a.time - b.time)) {
    if (done.has(h.id)) out.set(h.id, 'done');
    else if (nowMin >= endOf(h)) out.set(h.id, 'missed');
    else if (nowMin >= h.time) out.set(h.id, 'now');
    else if (!nextTaken) { out.set(h.id, 'next'); nextTaken = true; }
    else out.set(h.id, 'later');
  }
  return out;
}
