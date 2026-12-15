/**
 * How Spark is earned. Pure: the same days of data give the same Spark, so unticking a habit takes
 * its Spark back and a new phone shows the same numbers. Nothing here is stored as events.
 */
import { addDays, dayKey, eachDay, type Day, type DayRange, type Ms } from '@/lib/time';

import { goldenOf, inGolden } from './golden';

export const KINDS = ['habits', 'flame', 'water', 'checkin', 'journal', 'zen', 'gym', 'calls', 'memories', 'stories', 'ontime', 'chain', 'people', 'visits', 'zendnd', 'word', 'quit', 'golden', 'streak', 'boost'] as const;
export type Kind = (typeof KINDS)[number];

/** Days Spark is counted over. Older days roll into the stored `before`. */
export const WINDOW = 365;

/** Spark for each thing. The How to earn list on the Spark screen reads these. */
export const POINTS = {
  tick: 10, steps: 5, flame: 20, water: 5, checkin: 5, journal: 5, zen: 10, gym: 10, call: 5, memory: 5, story: 5,
  /** Memories, stories and calls count up to this many a day. */
  cap: 2, callCap: 3,
  /** A tick within 10 minutes of the habit's start, before or after. */
  onTime: 15,
  /** Three on-time ticks in a row on one day, once a day. */
  chain: 10,
  /** A person added, a birthday or phone first filled, a talking point ticked. 5 of each a day. */
  person: 20, detail: 10, talk: 5, peopleCap: 5,
  /** The first time a place of the app is opened, once per place. */
  visit: 10,
  zenDnd: 5, word: 5,
  /** A day in a private log that counts. */
  quit: 10,
} as const;

/** On-time ticks in a row that light the blue flame. */
export const CHAIN = 3;

/** Streak multipliers: from this many days, times num/den. Best first. */
export const MULTIPLIERS: readonly { from: number; num: number; den: number; label: string }[] = [
  { from: 100, num: 3, den: 2, label: 'x1.5' },
  { from: 30, num: 5, den: 4, label: 'x1.25' },
  { from: 7, num: 11, den: 10, label: 'x1.1' },
];

export type FlameState = 'lit' | 'rest' | 'frozen' | 'missed' | 'open';

/** Everything Spark reads, as plain data for a range of days. */
export type EarnInput = {
  /** Habits ticked on each day. */
  ticks: Record<Day, number>;
  /** Stops with every step ticked on each day. */
  steps: Record<Day, number>;
  flame: { days: Record<Day, FlameState>; runBefore: number; prev: FlameState | null };
  water: readonly Day[];
  checkin: readonly Day[];
  journal: readonly Day[];
  zen: readonly Day[];
  gym: readonly Day[];
  calls: Record<Day, number>;
  memories: Record<Day, number>;
  stories: Record<Day, number>;
  /** Days that earn double. */
  boostDays: readonly Day[];
  /** When each tick was made on its own day, oldest first. Missing days had none. */
  times: Record<Day, { min: number; onTime: boolean }[]>;
  /** People added, details first filled and talking points ticked, by the day they were made. */
  people: Record<Day, { added: number; filled: number; talk: number }>;
  /** Places opened for the first time on each day. */
  visits: Record<Day, number>;
  zenDnd: readonly Day[];
  word: readonly Day[];
  quit: readonly Day[];
};

export type Earned = {
  total: number;
  byDay: Record<Day, number>;
  byKind: Record<Kind, number>;
  /** Each day's Spark split by kind, for the days that earned. Sums over any days of the range, streak bonus included. */
  parts: Record<Day, Record<Kind, number>>;
};

/** The kinds and the total earned over some days of an already computed range. */
export function sumDays(e: Pick<Earned, 'parts'>, range: DayRange): { total: number; byKind: Record<Kind, number> } {
  const byKind = blankKinds();
  for (const day of eachDay(range)) {
    const part = e.parts[day];
    if (part) for (const kind of KINDS) byKind[kind] += part[kind];
  }
  return { total: KINDS.reduce((n, kind) => n + byKind[kind], 0), byKind };
}

export const blankKinds = (): Record<Kind, number> => Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<Kind, number>;

export function blankInput(): EarnInput {
  return { ticks: {}, steps: {}, flame: { days: {}, runBefore: 0, prev: null }, water: [], checkin: [], journal: [], zen: [], gym: [], calls: {}, memories: {}, stories: {}, boostDays: [], times: {}, people: {}, visits: {}, zenDnd: [], word: [], quit: [] };
}

/** Are there three on-time ticks in a row among a day's ticks? A late tick between them breaks the chain. */
export function hasChain(times: readonly { onTime: boolean }[]): boolean {
  let run = 0;
  for (const t of times) {
    run = t.onTime ? run + 1 : 0;
    if (run >= CHAIN) return true;
  }
  return false;
}

/** The multiplier a streak of `n` days earns, as a fraction. */
export function multiplierFor(n: number): { num: number; den: number } {
  const hit = MULTIPLIERS.find((m) => n >= m.from);
  return hit ? { num: hit.num, den: hit.den } : { num: 1, den: 1 };
}

const sets = (input: EarnInput) => ({ water: new Set(input.water), checkin: new Set(input.checkin), journal: new Set(input.journal), zen: new Set(input.zen), gym: new Set(input.gym), boost: new Set(input.boostDays), zenDnd: new Set(input.zenDnd), word: new Set(input.word), quit: new Set(input.quit) });

/** Spark for each day of a range, and in total. */
export function earnedOver(input: EarnInput, range: DayRange): Earned {
  const has = sets(input);
  const byDay: Record<Day, number> = {};
  const byKind = blankKinds();
  const parts: Record<Day, Record<Kind, number>> = {};
  let run = input.flame.runBefore;
  let prev = input.flame.prev;
  for (const k of eachDay(range)) {
    const state = input.flame.days[k];
    const ticks = input.ticks[k] ?? 0;
    const part = blankKinds();
    // A tick the day after a missed day (not frozen, not a rest day) is worth double.
    part.habits = ticks * POINTS.tick + (ticks > 0 && prev === 'missed' ? POINTS.tick : 0) + (input.steps[k] ?? 0) * POINTS.steps;
    if (state === 'lit') part.flame = POINTS.flame;
    if (has.water.has(k)) part.water = POINTS.water;
    if (has.checkin.has(k)) part.checkin = POINTS.checkin;
    if (has.journal.has(k)) part.journal = POINTS.journal;
    if (has.zen.has(k)) part.zen = POINTS.zen;
    if (has.gym.has(k)) part.gym = POINTS.gym;
    part.calls = Math.min(input.calls[k] ?? 0, POINTS.callCap) * POINTS.call;
    part.memories = Math.min(input.memories[k] ?? 0, POINTS.cap) * POINTS.memory;
    part.stories = Math.min(input.stories[k] ?? 0, POINTS.cap) * POINTS.story;
    const times = input.times?.[k] ?? [];
    part.ontime = times.filter((t) => t.onTime).length * POINTS.onTime;
    part.chain = hasChain(times) ? POINTS.chain : 0;
    const folks = input.people?.[k];
    if (folks) part.people = Math.min(folks.added, POINTS.peopleCap) * POINTS.person + Math.min(folks.filled, POINTS.peopleCap) * POINTS.detail + Math.min(folks.talk, POINTS.peopleCap) * POINTS.talk;
    part.visits = (input.visits?.[k] ?? 0) * POINTS.visit;
    if (has.zenDnd.has(k)) part.zendnd = POINTS.zenDnd;
    if (has.word.has(k)) part.word = POINTS.word;
    if (has.quit.has(k)) part.quit = POINTS.quit;
    // Golden hour: what the ticks made inside the day's golden hour earned counts again.
    const gold = goldenOf(k);
    part.golden = times.filter((t) => inGolden(gold, t.min)).reduce((n, t) => n + POINTS.tick + (t.onTime ? POINTS.onTime : 0), 0);

    if (state === 'lit') run += 1;
    else if (state === 'missed') run = 0;
    const base = KINDS.reduce((n, kind) => n + part[kind], 0);
    const { num, den } = multiplierFor(run);
    part.streak = Math.floor((base * num) / den) - base;
    if (has.boost.has(k)) part.boost = base + part.streak;
    prev = state ?? prev;

    let day = 0;
    for (const kind of KINDS) {
      byKind[kind] += part[kind];
      day += part[kind];
    }
    if (day > 0) {
      byDay[k] = day;
      parts[k] = part;
    }
  }
  const total = KINDS.reduce((n, kind) => n + byKind[kind], 0);
  return { total, byDay, byKind, parts };
}

/**
 * The window up to today: 365 days, but never back over a day already rolled into `before`. When the
 * phone's date goes forward and then back, the days that were rolled must not count a second time.
 */
export const windowOf = (today: Day, rolled: Day = ''): DayRange => {
  const from = addDays(today, -(WINDOW - 1));
  return { from: rolled !== '' && addDays(rolled, 1) > from ? addDays(rolled, 1) : from, to: today };
};

/** Spark earned in the last 365 days. `before` and what was spent are the store's, see `balanceOf`. */
export const earned = (input: EarnInput, today: Day, rolled: Day = ''): Earned => earnedOver(input, windowOf(today, rolled));

/** Spark in hand: earned and carried over, less what was spent. Never below 0 on screen. */
export const balanceOf = (lifetime: number, spent: number): number => Math.max(0, lifetime - spent);
