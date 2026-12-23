import { formatTime } from '@/lib/format';
import type { Min } from '@/lib/time';

import { endOf, spanOf, type Phase } from './span';
import type { Habit } from './types';

/** `25` as `25 min`, `130` as `2 h 10 min`, `60` as `1 h`. */
export function spanText(min: number): string {
  const total = Math.max(0, Math.round(min));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const SUFFIX = / ([ap]m)$/;

/** `7:00 to 8:00 am`, or `10:00 am to 6:00 pm` when the two sides differ. 24 hour phones read `07:00 to 08:00`. */
export function rangeText(h: Pick<Habit, 'time' | 'end'>): string {
  const a = formatTime(h.time);
  const b = formatTime(endOf(h));
  const sa = SUFFIX.exec(a)?.[1];
  const sb = SUFFIX.exec(b)?.[1];
  return `${sa && sa === sb ? a.replace(SUFFIX, '') : a} to ${b}`;
}

/** The range and the length: `7:00 to 8:00 am, 1 h`. */
export const rangeWithLength = (h: Pick<Habit, 'time' | 'end'>): string => `${rangeText(h)}, ${spanText(spanOf(h))}`;

/** Where a stop stands, in words: under way, coming up or missed. Null when there is nothing to say. */
export function statusText(h: Pick<Habit, 'time' | 'end'>, phase: Phase, nowMin: number): string | null {
  if (phase === 'missed') return 'Missed. Still counts if you tick it.';
  if (phase === 'now') return `Ends in ${spanText(endOf(h) - nowMin)}`;
  return phase === 'next' ? `In ${spanText(h.time - nowMin)}` : null;
}

type Item = Pick<Habit, 'id' | 'name' | 'time' | 'end'>;

/** The one line under the count: where the day stands. */
export function dayLine(items: readonly Item[], phase: ReadonlyMap<string, Phase>, nowMin: number, lit: boolean): string {
  if (items.length === 0) return 'Nothing planned today.';
  const of = (p: Phase) => items.filter((h) => phase.get(h.id) === p);
  const open = [...of('now'), ...of('next'), ...of('later'), ...of('missed')];
  if (open.length === 0) return lit ? 'All done. Flame is lit.' : 'All done.';
  const now = of('now')[0];
  if (now) return `Now: ${now.name} until ${formatTime(endOf(now))}`;
  const next = of('next')[0];
  if (next) return `Next: ${next.name} at ${formatTime(next.time)}, in ${spanText(next.time - nowMin)}`;
  const n = of('missed').length;
  if (n === 0) return 'Only optional ones left.';
  return `Nothing more today. ${n} missed.`;
}

/** Where the "Now" marker goes: before the first row that has not ended yet. Rows are in time order. */
export function markerIndex(items: readonly Pick<Habit, 'time' | 'end'>[], nowMin: Min): number {
  const i = items.findIndex((h) => endOf(h) > nowMin);
  return i === -1 ? items.length : i;
}
