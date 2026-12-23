/**
 * Streak rules (docs/SCOPE.md > Rules > Streaks, docs/specs/today.md > Streak), as pure functions.
 * - A habit's flame lights when it is done. Rest days, paused days and frozen days never break it.
 * - The main flame lights when the day reaches the daily target (1, 3 or all habits).
 * - A closed day is a `DaySnapshot`. Editing a habit or the target never changes a closed day.
 * - `replay` walks the snapshots and decides which missed days a freeze saved (all or nothing per run).
 */
import { eachDay, addDays, dayKey, weekday, type Day } from '@/lib/time';
import { create } from '@/lib/record';
import type { BoughtFreeze, Celebration, DaySnapshot, DayState, Habit, HabitsData, HabitSkip, HabitTick, Modes } from './types';

export const MILESTONES = [7, 14, 30, 50, 100, 365] as const;
/** Freezes in hand never go above this. */
export const MAX_FREEZES = 2;
/** Freezes bought in the Spark shop that can wait in hand at once. They come on top of the earned ones. */
export const MAX_BOUGHT = 3;
/** Lit days in a row that earn one freeze. */
export const FREEZE_EVERY = 7;
const MAX_WALK = 4000;

/** What the streak maths reads. A test can pass just these. */
export type Hist = Pick<HabitsData, 'habits' | 'ticks' | 'snapshots' | 'target'> & Partial<Pick<HabitsData, 'celebrations' | 'settledThrough' | 'skips' | 'boughtFreezes'>>;

const todayKey = (): Day => dayKey();

/* ---------- indexes, rebuilt only when the arrays change ---------- */

const byHabit = new WeakMap<HabitTick[], Map<string, Set<Day>>>();
const byDay = new WeakMap<HabitTick[], Map<Day, Set<string>>>();
const bySnap = new WeakMap<DaySnapshot[], Map<Day, DaySnapshot>>();

function indexTicks(ticks: HabitTick[]): void {
  if (byHabit.has(ticks)) return;
  const h = new Map<string, Set<Day>>();
  const d = new Map<Day, Set<string>>();
  for (const t of ticks) {
    if (t.deletedAt !== null) continue;
    if (!h.has(t.habitId)) h.set(t.habitId, new Set());
    h.get(t.habitId)!.add(t.day);
    if (!d.has(t.day)) d.set(t.day, new Set());
    d.get(t.day)!.add(t.habitId);
  }
  byHabit.set(ticks, h);
  byDay.set(ticks, d);
}

const skipIndex = new WeakMap<HabitSkip[], Set<string>>();
const NO_SKIPS: HabitSkip[] = [];

/** Did the user skip this habit on that day? A skipped habit is not planned, so it is never missed. */
export function isSkipped(d: Pick<Hist, 'skips'>, id: string, day: Day): boolean {
  const skips = d.skips ?? NO_SKIPS;
  let set = skipIndex.get(skips);
  if (!set) {
    set = new Set(skips.filter((s) => s.deletedAt === null).map((s) => `${s.habitId}|${s.day}`));
    skipIndex.set(skips, set);
  }
  return set.has(`${id}|${day}`);
}

export const isDone = (d: Pick<Hist, 'ticks'>, id: string, day: Day): boolean => {
  indexTicks(d.ticks);
  return byHabit.get(d.ticks)!.get(id)?.has(day) ?? false;
};

/** Ids of the habits ticked on a day. */
export function doneOn(d: Pick<Hist, 'ticks'>, day: Day): Set<string> {
  indexTicks(d.ticks);
  return byDay.get(d.ticks)!.get(day) ?? new Set();
}

export function snapshotOf(d: Pick<Hist, 'snapshots'>, day: Day): DaySnapshot | undefined {
  let m = bySnap.get(d.snapshots);
  if (!m) {
    m = new Map(d.snapshots.filter((s) => s.deletedAt === null).map((s) => [s.day, s]));
    bySnap.set(d.snapshots, m);
  }
  return m.get(day);
}

/* ---------- days ---------- */

export function isPaused(h: Habit, k: Day, modes: Modes): boolean {
  const m = modes[k];
  return !!m && h.pauseIn.includes(m);
}

/** The habit is planned for that day: made by then, its weekday, not archived, not paused by a day mode. */
export function scheduledOn(h: Habit, k: Day, modes: Modes): boolean {
  return h.archivedAt === null && k >= h.activeFrom && !!h.days[weekday(k)] && !isPaused(h, k, modes);
}

/** Planned, but free to leave open that day: the person said so for this kind of day. */
export const isOptional = (h: Pick<Habit, 'easyIn'>, k: Day, modes: Modes): boolean => (h.easyIn ?? []).includes(modes[k] ?? 'Normal');

export type DayInfo = { planned: string[]; /** Must be done to light the flame. */ counting: string[]; /** Planned and free to leave open. A tick still helps the flame. */ optional: string[]; done: string[]; needed: number; target: Hist['target']; mode: NonNullable<Modes[string]>; state: DayState };

const needOf = (target: Hist['target'], counting: number): number => (target === 'all' ? counting : Math.min(target, counting));

/** `full` lights a day where everything is optional once that many are done anyway. */
function stateOf(needed: number, counted: number, full = 0): DayState {
  if (needed === 0) return full > 0 && counted >= full ? 'lit' : 'rest';
  return counted >= needed ? 'lit' : 'open';
}

/** Of some optional habits, the ones that count toward the main flame. */
const flameOf = (d: Pick<Hist, 'habits'>, ids: readonly string[], k: Day): string[] => ids.filter((id) => d.habits.some((h) => h.id === id && h.counts && k >= h.flameFrom));
/** What lights a day with nothing it must do. */
const fullOf = (target: Hist['target'], must: number, extra: number): number => (must === 0 && extra > 0 ? needOf(target, extra) : 0);

/** Did the person buy a rest day pass for this day? */
export const isRestPass = (d: Pick<Hist, 'boughtFreezes'>, k: Day): boolean => (d.boughtFreezes ?? []).some((b) => b.deletedAt === null && b.kind === 'rest' && b.for === k);

/** A day worked out from today's habits and ticks. */
export function liveDay(d: Hist, k: Day, modes: Modes): DayInfo {
  const planned = d.habits.filter((h) => scheduledOn(h, k, modes) && !isSkipped(d, h.id, k));
  const optional = planned.filter((h) => isOptional(h, k, modes)).map((h) => h.id);
  const counting = planned.filter((h) => h.counts && k >= h.flameFrom && !optional.includes(h.id));
  const extra = flameOf(d, optional, k);
  const done = doneOn(d, k);
  // A rest day pass makes the day a rest day: the streak holds and nothing is missed.
  const needed = isRestPass(d, k) ? 0 : needOf(d.target, counting.length);
  const counted = counting.filter((h) => done.has(h.id)).length + extra.filter((id) => done.has(id)).length;
  return {
    planned: planned.map((h) => h.id),
    counting: counting.map((h) => h.id),
    optional,
    done: [...done],
    needed,
    target: d.target,
    mode: modes[k] ?? 'Normal',
    state: stateOf(needed, counted, isRestPass(d, k) ? 0 : fullOf(d.target, counting.length, extra.length)),
  };
}

/** A closed day reads its snapshot. Today and unsettled days are worked out live. */
export function dayInfo(d: Hist, k: Day, modes: Modes): DayInfo {
  const s = snapshotOf(d, k);
  return s ? { planned: s.planned, counting: s.counting, optional: s.optional ?? [], done: s.done, needed: s.needed, target: s.target, mode: s.mode, state: s.state } : liveDay(d, k, modes);
}

/** Habits planned for a day that count toward the main flame. */
export function plannedFor(d: Hist, k: Day, modes: Modes): Habit[] {
  return d.habits.filter((h) => scheduledOn(h, k, modes) && !isSkipped(d, h.id, k) && !isOptional(h, k, modes) && h.counts && k >= h.flameFrom);
}

export const needed = (d: Hist, k: Day, modes: Modes): number => dayInfo(d, k, modes).needed;

export function doneCount(d: Hist, k: Day, modes: Modes): number {
  const i = dayInfo(d, k, modes);
  const done = new Set(i.done);
  return [...i.counting, ...flameOf(d, i.optional, k)].filter((id) => done.has(id)).length;
}

/** One line on what today still needs, for the streak page. */
export function todayLine(d: Hist, modes: Modes, today: Day): string {
  const i = dayInfo(d, today, modes);
  if (i.needed === 0) return 'Rest day. Your streak holds.';
  const left = i.needed - doneCount(d, today, modes);
  if (left <= 0) return 'Lit today. Come back tomorrow.';
  return left === 1 ? '1 more habit lights today.' : `${left} more habits light today.`;
}

/** Day state for the main flame. */
export const dayState = (d: Hist, k: Day, modes: Modes): DayState => dayInfo(d, k, modes).state;

/** First day any habit existed, or today. */
export function firstDay(d: Hist): Day {
  const days = [...d.habits.map((h) => h.activeFrom), ...d.snapshots.filter((s) => s.deletedAt === null).map((s) => s.day)];
  return days.reduce((a, b) => (b < a ? b : a), todayKey());
}

/* ---------- replay ---------- */

export type DayStatus = 'lit' | 'rest' | 'frozen' | 'missed';
export type Replay = {
  status: Map<Day, DayStatus>;
  frozen: Day[];
  /** Freezes in hand after the last closed day: earned and bought together. */
  freezes: number;
  /** Of those, the ones earned by lit days (2 at most). */
  earned: number;
  /** Of those, the ones bought in the Spark shop and not used yet. */
  bought: number;
  /** Lit days in a row since the last break. */
  litRun: number;
  /** Longest main streak the closed days gave. */
  best: number;
  /** Main streak at the end of the last closed day. */
  current: number;
};

const replays = new WeakMap<DaySnapshot[], { bought: readonly BoughtFreeze[]; out: Replay }>();
const NO_BOUGHT: readonly BoughtFreeze[] = [];

/**
 * Walk the closed days in order. A run of open days is resolved as a whole: a freeze for each
 * day when the streak is alive and enough freezes are in hand, otherwise the streak breaks and
 * no freeze is spent. One freeze is earned for every 7 lit days in a row, 2 at most.
 * A bought freeze joins the ones in hand from the day it was bought, never expires and is spent
 * after the earned ones. Pure, and the same answer however often it runs.
 */
export function replay(snapshots: readonly DaySnapshot[], boughtList: readonly BoughtFreeze[] = NO_BOUGHT): Replay {
  const cached = replays.get(snapshots as DaySnapshot[]);
  if (cached && cached.bought === boughtList) return cached.out;
  const live = boughtList.filter((b) => b.deletedAt === null && b.kind !== 'rest');
  // A plain freeze protects the days from its purchase day on. A repair is for one break only: the day it was
  // bought, or the day before, when that day starts a break. It is never held for later.
  const buys = live.filter((b) => b.kind !== 'repair').map((b) => b.day).sort();
  const repairs = live.filter((b) => b.kind === 'repair').map((b) => b.day).sort();
  let next = 0;
  /** Bought freezes in hand, as the day each was bought. */
  const pool: Day[] = [];
  /** Bought freezes up to a day are in hand. Null takes them all. */
  const take = (upto: Day | null) => {
    while (next < buys.length && (upto === null || buys[next] <= upto)) {
      pool.push(buys[next]);
      next += 1;
    }
  };
  const list = snapshots.filter((s) => s.deletedAt === null).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const status = new Map<Day, DayStatus>();
  const frozen: Day[] = [];
  let freezes = 0;
  let litRun = 0;
  let current = 0;
  let best = 0;
  let alive = false;
  let run: Day[] = [];

  const resolve = () => {
    if (!run.length) return;
    // Earned freezes go to the first days: a bought freeze can only reach the days after its purchase.
    const early = alive ? Math.min(freezes, run.length) : 0;
    const left = run.slice(early);
    const spare = pool;
    let ok = alive;
    const useBought = new Set<number>();
    const usedRepair = new Set<number>();
    for (const k of ok ? left : []) {
      const r = k === run[0] ? repairs.findIndex((x, i) => !usedRepair.has(i) && (x === k || x === addDays(k, 1))) : -1;
      if (r >= 0) { usedRepair.add(r); continue; }
      const i = spare.findIndex((x, j) => !useBought.has(j) && x <= k);
      if (i < 0) { ok = false; break; }
      useBought.add(i);
    }
    if (ok) {
      freezes -= early;
      // Used repairs are gone for good, used plain freezes leave the pool.
      [...useBought].sort((x, y) => y - x).forEach((i) => pool.splice(i, 1));
      [...usedRepair].sort((x, y) => y - x).forEach((i) => repairs.splice(i, 1));
      for (const k of run) {
        status.set(k, 'frozen');
        frozen.push(k);
      }
    } else {
      for (const k of run) status.set(k, 'missed');
      if (alive) {
        alive = false;
        litRun = 0;
        current = 0;
      }
    }
    run = [];
  };

  for (const s of list) {
    take(s.day);
    if (s.state === 'rest') {
      status.set(s.day, 'rest');
    } else if (s.state === 'open') {
      run.push(s.day);
    } else {
      resolve();
      status.set(s.day, 'lit');
      alive = true;
      litRun += 1;
      current += 1;
      best = Math.max(best, current);
      if (litRun % FREEZE_EVERY === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
    }
  }
  take(null);
  resolve();
  const out: Replay = { status, frozen, freezes: freezes + pool.length, earned: freezes, bought: pool.length, litRun, best, current };
  replays.set(snapshots as DaySnapshot[], { bought: boughtList, out });
  return out;
}

/** Status of a closed or unsettled day for the main flame. Days with no snapshot read their live state. */
export function statusOf(d: Hist, k: Day, modes: Modes): DayStatus {
  const r = replay(d.snapshots, d.boughtFreezes).status.get(k);
  if (r) return r;
  const s = liveDay(d, k, modes).state;
  return s === 'lit' ? 'lit' : s === 'rest' ? 'rest' : 'missed';
}

const isFrozen = (d: Hist, k: Day): boolean => replay(d.snapshots, d.boughtFreezes).status.get(k) === 'frozen';

/** Main streak and the day it started. Today counts when lit and never ends the run while open. */
export function mainStreak(d: Hist, modes: Modes, now: Day = todayKey()): { n: number; since: Day } {
  let n = 0;
  let since = now;
  if (dayInfo(d, now, modes).state === 'lit') n = 1;
  const start = firstDay(d);
  let k = addDays(now, -1);
  for (let i = 0; i < MAX_WALK && k >= start; i++, k = addDays(k, -1)) {
    const s = statusOf(d, k, modes);
    if (s === 'lit') {
      n++;
      since = k;
    } else if (s === 'missed') break;
  }
  return { n, since: n ? since : now };
}

/** Best main streak ever: the longest run in the closed days, or today's run when that is longer. */
export function mainBest(d: Hist, modes: Modes, now: Day = todayKey()): number {
  return Math.max(replay(d.snapshots, d.boughtFreezes).best, mainStreak(d, modes, now).n);
}

/** Was the habit planned that day, but free to leave open? */
export const optionalThen = (d: Hist, h: Habit, k: Day, modes: Modes): boolean => {
  const s = snapshotOf(d, k);
  return s ? (s.optional ?? []).includes(h.id) : scheduledOn(h, k, modes) && !isSkipped(d, h.id, k) && isOptional(h, k, modes);
};

/** Did the habit have to be done that day? An optional one did not. A closed day answers from its snapshot. */
export const scheduledThen = (d: Hist, h: Habit, k: Day, modes: Modes): boolean => {
  const s = snapshotOf(d, k);
  return (s ? s.planned.includes(h.id) : scheduledOn(h, k, modes) && !isSkipped(d, h.id, k)) && !optionalThen(d, h, k, modes);
};

/** A habit's run and the day it started. A tick on a day it was not planned still adds 1. */
export function habitRun(d: Hist, h: Habit, modes: Modes, now: Day = todayKey()): { n: number; since: Day } {
  let n = 0;
  let since = now;
  if (isDone(d, h.id, now)) n = 1;
  let k = addDays(now, -1);
  for (let i = 0; i < MAX_WALK && k >= h.activeFrom; i++, k = addDays(k, -1)) {
    if (isDone(d, h.id, k)) {
      n++;
      since = k;
    } else if (!scheduledThen(d, h, k, modes) || isFrozen(d, k)) continue;
    else break;
  }
  return { n, since: n ? since : now };
}

export const habitStreak = (d: Hist, h: Habit, modes: Modes, now: Day = todayKey()): number => habitRun(d, h, modes, now).n;

/** Longest run of one habit. Derived, so unticking a mis-tap lowers it again. */
export function habitBest(d: Hist, h: Habit, modes: Modes, now: Day = todayKey()): number {
  let run = 0;
  let best = 0;
  for (let k = h.activeFrom, i = 0; k < now && i < MAX_WALK; k = addDays(k, 1), i++) {
    if (isDone(d, h.id, k)) {
      run++;
      best = Math.max(best, run);
    } else if (scheduledThen(d, h, k, modes) && !isFrozen(d, k)) run = 0;
  }
  if (isDone(d, h.id, now)) run++;
  return Math.max(best, run);
}

/** The next milestone above `n`. After 365 it is the next multiple of 365 (open question 3). */
export function nextMilestone(n: number): number {
  return MILESTONES.find((m) => m > n) ?? (Math.floor(n / 365) + 1) * 365;
}

/** Done share of the planned days this month so far. `pct` is null before any planned day closed. */
export function monthScore(d: Hist, h: Habit, modes: Modes, now: Day = todayKey()): { planned: number; done: number; pct: number | null } {
  let planned = 0;
  let done = 0;
  const first = `${now.slice(0, 7)}-01`;
  for (const k of eachDay({ from: first, to: now })) {
    const did = isDone(d, h.id, k);
    if (did) done++;
    if (did || (k !== now && k >= h.activeFrom && scheduledThen(d, h, k, modes))) planned++;
  }
  return { planned, done, pct: planned ? Math.round((done / planned) * 100) : null };
}

export type CellState = { fill: boolean; missed: boolean; label: string };
const BLANK: CellState = { fill: false, missed: false, label: '' };

/** Calendar cell for one habit. */
export function habitCell(d: Hist, h: Habit, k: Day, modes: Modes, now: Day = todayKey()): CellState {
  if (isDone(d, h.id, k)) return { fill: true, missed: false, label: '' };
  if (k > now || k < h.activeFrom) return BLANK;
  if (isSkipped(d, h.id, k)) return { fill: false, missed: false, label: 'skipped' };
  if (optionalThen(d, h, k, modes)) return k === now ? BLANK : { fill: false, missed: false, label: 'free' };
  if (!scheduledThen(d, h, k, modes)) {
    const mode = snapshotOf(d, k)?.mode ?? modes[k];
    return { fill: false, missed: false, label: mode && h.pauseIn.includes(mode) ? mode.toLowerCase() : 'rest' };
  }
  if (k === now) return BLANK;
  if (isFrozen(d, k)) return { fill: false, missed: false, label: 'freeze' };
  return { fill: false, missed: true, label: '' };
}

/** Calendar cell for the main flame. */
export function mainCell(d: Hist, k: Day, modes: Modes, now: Day = todayKey()): CellState {
  if (k > now || k < firstDay(d)) return BLANK;
  const s = k === now ? dayInfo(d, k, modes).state : statusOf(d, k, modes);
  if (s === 'lit') return { fill: true, missed: false, label: '' };
  if (s === 'rest') return { fill: false, missed: false, label: 'rest' };
  if (k === now || s === 'open') return BLANK;
  if (s === 'frozen') return { fill: false, missed: false, label: 'freeze' };
  return { fill: false, missed: true, label: '' };
}

/** Days in a range whose main flame was lit. */
export function litDays(d: Hist, range: { from: Day; to: Day }, modes: Modes, now: Day = todayKey()): Day[] {
  return eachDay(range).filter((k) => k <= now && (k === now ? dayInfo(d, k, modes).state === 'lit' : statusOf(d, k, modes) === 'lit'));
}

/** Habit ticks over habit days planned, 0 to 1. Null when nothing was planned. */
export function habitRate(d: Hist, range: { from: Day; to: Day }, modes: Modes, now: Day = todayKey()): number | null {
  let planned = 0;
  let done = 0;
  for (const k of eachDay(range)) {
    if (k > now) break;
    const i = dayInfo(d, k, modes);
    const did = new Set(i.done);
    const due = i.planned.filter((id) => did.has(id) || !i.optional.includes(id));
    planned += due.length;
    done += due.filter((id) => did.has(id)).length;
  }
  return planned ? done / planned : null;
}

/* ---------- closing days ---------- */

/** A snapshot of one day, from the habits and ticks as they are now. */
export function snapshotDay(d: Hist, k: Day, modes: Modes, at: number): DaySnapshot {
  const i = liveDay(d, k, modes);
  return create<DaySnapshot>({ day: k, planned: i.planned, counting: i.counting, ...(i.optional.length ? { optional: i.optional } : null), done: i.done, needed: i.needed, target: i.target, mode: i.mode, state: i.state }, at);
}

/** Recompute `done` and `state` of a closed day after a late tick. `needed` and `counting` stay as they were. */
export function refreshSnapshot(d: Hist, s: DaySnapshot, at: number): DaySnapshot {
  const done = [...doneOn(d, s.day)];
  const extra = flameOf(d, s.optional ?? [], s.day);
  const counted = [...s.counting, ...extra].filter((id) => done.includes(id)).length;
  return { ...s, done, state: stateOf(s.needed, counted, isRestPass(d, s.day) ? 0 : fullOf(s.target, s.counting.length, extra.length)), updatedAt: at };
}

const firstActive = (d: Hist): Day | null => d.habits.reduce<Day | null>((a, h) => (a === null || h.activeFrom < a ? h.activeFrom : a), null);

/**
 * Snapshots for every day up to yesterday that has none. Null when nothing is due: a second call
 * returns null, and a clock that moved back changes nothing, because `settledThrough` never moves back.
 */
export function closeDays(d: Hist & { settledThrough: Day }, modes: Modes, today: Day, at: number): { snapshots: DaySnapshot[]; settledThrough: Day } | null {
  const last = addDays(today, -1);
  if (d.settledThrough >= last) return null;
  const first = firstActive(d);
  const from = d.settledThrough ? addDays(d.settledThrough, 1) : first;
  const made: DaySnapshot[] = [];
  if (from && first) {
    const start = [from, first, addDays(last, -MAX_WALK)].reduce((a, b) => (b > a ? b : a));
    for (const k of eachDay({ from: start, to: last })) if (!snapshotOf(d, k)) made.push(snapshotDay(d, k, modes, at));
  }
  return { snapshots: [...d.snapshots, ...made], settledThrough: last };
}

/* ---------- milestones ---------- */

export const isMilestone = (n: number): boolean => (MILESTONES as readonly number[]).includes(n);

const same = (c: Celebration, scope: string, runStart: Day, n: number) => c.deletedAt === null && c.scope === scope && c.runStart === runStart && c.n === n;

/** True once per scope, run and milestone. A shown or queued celebration blocks a second one. */
export function shouldCelebrate(d: Pick<Hist, 'celebrations'>, scope: string, runStart: Day, n: number): boolean {
  return isMilestone(n) && !(d.celebrations ?? []).some((c) => same(c, scope, runStart, n));
}

export function celebrateLine(n: number): string {
  const words: Record<number, string> = {
    7: 'One week straight. You ate.',
    14: 'Two weeks straight. You ate.',
    30: 'A whole month straight. You ate.',
    50: 'Fifty days straight. Unreal.',
    100: 'Triple digits. Legend behaviour.',
    365: 'A full year. Iconic.',
  };
  return words[n] ?? `${n} days straight. Keep going.`;
}
