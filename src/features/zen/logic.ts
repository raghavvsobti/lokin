/** Pure rules for Zen mode: the goal, streak, crediting listened seconds and labels. */
import type { MediaRef } from '@/lib/media';
import type { BaseRecord } from '@/lib/record';
import { addDays, atMin, dayKey, type Day, type Min, type Ms } from '@/lib/time';

export const KINDS = ['Morning', 'Sleep', 'Breathing', 'Focus'] as const;
export type Kind = (typeof KINDS)[number];

export type ZenSession = BaseRecord & {
  name: string;
  kind: Kind;
  secs: number;
  fade: boolean;
  loop: boolean;
  /** The copy lokin keeps. Null for a sample, or while an old cache file waits to be moved. */
  media: MediaRef | null;
  legacyUri: string | null;
  missing: boolean;
  /** The original display name, never shown as the title. */
  origin: string;
  bytes: number;
  lastPlayedAt: Ms | null;
  /** Demo only: no sound behind it. */
  sample: boolean;
};

/** Seconds listened on one day. The id is the day. */
/** Listening on one day. `dnd` is set when Do Not Disturb was on while some of it was heard (Spark). */
export type ZenLog = BaseRecord & { day: Day; secs: number; dnd?: boolean; /** The longest single listen of the day heard under Do Not Disturb, in seconds. Spark pays for 5 minutes. */ dndMax?: number };

/** A session must run this long under Do Not Disturb to count for Spark. */
export const DND_MIN_SECS = 300;

export type GoalChange = { from: Day; goalMin: number };

export const GOAL_MIN = 5;
export const GOAL_MAX = 60;
export const GOAL_STEP = 5;
export const MIN_SECS = 10;
export const MAX_SECS = 3 * 3600;
export const MAX_BYTES = 500 * 1024 * 1024;
export const MAX_NAME = 60;
const DAY_CAP = 24 * 3600;

/** The goal in force on `day`: the last change that starts on or before it, else the base goal. */
export function goalFor(base: number, history: readonly GoalChange[], day: Day): number {
  let goal = base;
  let from = '';
  for (const h of history) if (h.from <= day && h.from >= from) { goal = h.goalMin; from = h.from; }
  return goal;
}

export const counts = (secs: number, goalMin: number): boolean => secs >= goalMin * 60;

const secsOn = (logs: readonly ZenLog[], day: Day): number => logs.filter((l) => l.deletedAt === null && l.day === day).reduce((n, l) => n + l.secs, 0);

/** True when the day met the goal that was in force on that day. */
export const isLit = (logs: readonly ZenLog[], base: number, history: readonly GoalChange[], day: Day): boolean =>
  counts(secsOn(logs, day), goalFor(base, history, day));

/** Consecutive lit days, counting today once it passes the goal. */
export function zenStreak(logs: readonly ZenLog[], base: number, history: readonly GoalChange[], today: Day): number {
  let n = 0;
  for (let d = isLit(logs, base, history, today) ? today : addDays(today, -1); isLit(logs, base, history, d); d = addDays(d, -1)) n += 1;
  return n;
}

/** The longest run of lit days. */
export function zenBest(logs: readonly ZenLog[], base: number, history: readonly GoalChange[]): number {
  const days = [...new Set(logs.filter((l) => l.deletedAt === null).map((l) => l.day))].filter((d) => isLit(logs, base, history, d)).sort();
  let best = 0;
  let run = 0;
  let prev: Day | null = null;
  for (const d of days) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** Splits `secs` of listening that ended at `endMs` between the days it was played on. */
export function creditSplit(endMs: Ms, secs: number): { day: Day; secs: number }[] {
  if (secs <= 0) return [];
  const startMs = endMs - secs * 1000;
  const endDay = dayKey(endMs);
  const startDay = dayKey(startMs);
  if (startDay === endDay) return [{ day: endDay, secs }];
  const midnight = atMin(endDay, 0);
  const before = Math.min(secs, Math.max(0, Math.round((midnight - startMs) / 1000)));
  return [{ day: startDay, secs: before }, { day: endDay, secs: secs - before }].filter((p) => p.secs > 0);
}

/** Add seconds to one day's total, capped at 24 hours. */
export function addSecs(current: number, add: number): number {
  return Math.min(DAY_CAP, current + Math.max(0, add));
}

export const minutesLabel = (secs: number): string => `${Math.max(1, Math.round(secs / 60))} min`;

/** '11 MB' from bytes. */
export function sizeLabel(bytes: number): string {
  if (!bytes) return '';
  return bytes >= 1024 * 1024 ? `${Math.round(bytes / (1024 * 1024))} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** 'morning-calm.mp3' becomes 'Morning calm'. */
export function nameFromFile(file: string): string {
  const s = file.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (s.charAt(0).toUpperCase() + s.slice(1)).slice(0, MAX_NAME);
}

/** 4 min 12 s of 12 min, for screen readers. */
export function spokenTime(t: number, total: number): string {
  const say = (s: number) => {
    const m = Math.floor(s / 60);
    const r = Math.round(s % 60);
    return [m ? `${m} ${m === 1 ? 'minute' : 'minutes'}` : '', r || !m ? `${r} ${r === 1 ? 'second' : 'seconds'}` : ''].filter(Boolean).join(' ');
  };
  return `${say(t)} of ${say(total)}`;
}

/** Why a picked file is refused, or null. */
export function fileError(secs: number, bytes: number): string | null {
  if (!Number.isFinite(secs) || secs <= 0) return 'Cannot play this file. Try an mp3, m4a or wav';
  if (secs < MIN_SECS) return 'That file is too short';
  if (secs > MAX_SECS || bytes > MAX_BYTES) return 'That file is too big for lokin';
  return null;
}

/** The breathing clock: one 8 second cycle, in for 4 and out for 4. Scale runs 0.78 to 1 and back. */
export function breath(elapsedMs: number): { scale: number; phase: 'in' | 'out' } {
  'worklet';
  const t = ((elapsedMs % 8000) + 8000) % 8000;
  const phase = t < 4000 ? 'in' : 'out';
  const k = phase === 'in' ? t / 4000 : (8000 - t) / 4000;
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * k);
  return { scale: 0.78 + 0.22 * eased, phase };
}

/** The time of the reminder as a daily ping, or null when off. */
export const reminderLine = (min: Min | null, show: (m: Min) => string): string => (min === null ? 'Off' : `Daily, ${show(min)}`);
