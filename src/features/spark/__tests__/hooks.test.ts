import '@/features';

import { makeData, makeHabit, settled, tickOn } from '@/features/habits/__tests__/helpers';
import { useHabits } from '@/features/habits/store';
import { useStories } from '@/features/stories/store';
import { registry } from '@/lib/registry';
import { create } from '@/lib/record';
import { stat } from '@/lib/stats';
import { addDays, atMin } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { balanceNow } from '../actions';
import { hooksNow, placeBet, spin, syncHooks } from '../hookActions';
import { BADGES, bossDay, hasPerfectWeek, spinOf, weakest, weekOf } from '../hooks';
import { liveSeasons, RUNS, SEASONS } from '../seasons';
import { resetSparkSummary } from '../selectors';
import { seed, empty, useSparkStore } from '../store';
import { MYSTERY_POOL } from '../items';

/** A Sunday, so this week is Mon 7 Dec to Sun 13 Dec and last week is 30 Nov to 6 Dec. */
const SUN = '2026-12-13';
const d = (n: number) => addDays(SUN, n);
const summary = () => stat('spark.summary')!;
const hooks = () => stat('spark.hooks')!;

beforeEach(() => {
  useTestClock(`${SUN}T10:20`);
  registry.resetAll();
  resetSparkSummary();
});

/** Two habits every day. `a` was ticked 6 days last week, `b` 2. */
function twoHabits(thisWeek: { a?: number[]; b?: number[] } = {}) {
  const base = { activeFrom: d(-90), flameFrom: d(-90) };
  const a = makeHabit({ id: 'a', name: 'Read', order: 0, ...base });
  const b = makeHabit({ id: 'b', name: 'Meditate', order: 1, ...base });
  const ticks = [...[-13, -12, -11, -10, -9, -8].map((n) => tickOn('a', d(n))), ...[-13, -12].map((n) => tickOn('b', d(n))), ...(thisWeek.a ?? []).map((n) => tickOn('a', d(n))), ...(thisWeek.b ?? []).map((n) => tickOn('b', d(n)))];
  useHabits.setState(settled(makeData({ habits: [a, b], ticks, target: 1 }), {}, SUN));
}

describe('weekly bounty', () => {
  it('SPARK-160 the weakest habit of last week gets the bounty, and 5 ticks this week pay +75 once', () => {
    twoHabits({ b: [-6, -5, -4, -3] });
    expect(weakest([{ id: 'a', name: 'A', planned: 7, ticks: 6 }, { id: 'b', name: 'B', planned: 7, ticks: 2 }])?.id).toBe('b');
    expect(weakest([{ id: 'a', name: 'A', planned: 2, ticks: 0 }])).toBeNull();
    const h = hooks().bounty;
    expect(h.habit?.name).toBe('Meditate');
    expect(h).toMatchObject({ ticks: 4, need: 5, reward: 75, done: false });
    expect(syncHooks().spark).toBe(0);
    useHabits.getState().tick('b', SUN, true);
    expect(hooks().bounty.done).toBe(true);
    const before = summary().lifetime;
    expect(syncHooks().spark).toBeGreaterThanOrEqual(75);
    expect(syncHooks().spark).toBe(0);
    expect((useSparkStore.getState().rewards ?? []).filter((r) => r.kind === 'bounty')).toHaveLength(1);
    expect(summary().lifetime).toBe(before + 75);
    expect(hooks().bounty.claimed).toBe(true);
  });
});

describe('daily spin', () => {
  it('SPARK-161 one free spin after the first tick, the same result for the same day, and only once', () => {
    twoHabits();
    expect(hooks().spin).toMatchObject({ ready: false, ticked: false });
    expect(spin()).toEqual({ ok: false, reason: 'Tick a habit first, then spin.' });
    useHabits.getState().tick('a', SUN, true);
    expect(hooks().spin.ready).toBe(true);
    const want = spinOf(SUN, []);
    expect(hooks().spin.result).toEqual(want);
    const r = spin();
    expect(r).toMatchObject({ ok: true, spark: want.spark, shards: want.shards });
    expect(spin()).toEqual({ ok: false, reason: 'You already spun today.' });
    expect(hooks().spin).toMatchObject({ used: true, ready: false });
  });

  it('SPARK-162 a spin is 5 to 50 Spark, a freeze shard or a rare look, picked from the day', () => {
    const kinds = new Set<string>();
    for (let n = 0; n < 200; n++) {
      const r = spinOf(d(n), []);
      kinds.add(r.kind);
      expect(spinOf(d(n), [])).toEqual(r);
      if (r.kind === 'spark') { expect(r.spark).toBeGreaterThanOrEqual(5); expect(r.spark).toBeLessThanOrEqual(50); expect(r.spark % 5).toBe(0); }
      if (r.kind === 'shard') expect(r.shards).toBe(1);
      if (r.kind === 'look') expect(MYSTERY_POOL).toContain(r.look);
    }
    expect([...kinds].sort()).toEqual(['look', 'shard', 'spark']);
    // With every look owned the rare roll gives Spark instead.
    for (let n = 0; n < 200; n++) expect(spinOf(d(n), MYSTERY_POOL).kind).not.toBe('look');
  });
});

describe('bet on yourself', () => {
  it('SPARK-163 a stake of 100 to 500 is taken at once, one bet a week, and a bet needs a habit with days left', () => {
    twoHabits();
    useSparkStore.setState({ before: 1000 });
    const had = balanceNow();
    expect(placeBet('a', 1, 99)).toEqual({ ok: false, reason: 'Bet between 100 and 500 Spark.' });
    expect(placeBet('a', 1, 520)).toEqual({ ok: false, reason: 'Bet between 100 and 500 Spark.' });
    expect(placeBet('a', 1, 120)).toEqual({ ok: false, reason: 'Bet between 100 and 500 Spark.' });
    expect(placeBet('zzz', 1, 100)).toEqual({ ok: false, reason: 'That habit has no days left this week.' });
    expect(placeBet('a', 3, 100)).toEqual({ ok: false, reason: 'Pick 1 to 1 ticks.' });
    expect(placeBet('a', 1, 200)).toEqual({ ok: true });
    expect(balanceNow()).toBe(had - 200);
    expect(placeBet('b', 1, 100)).toEqual({ ok: false, reason: 'You already have a bet this week.' });
    expect(hooks().bet.current).toMatchObject({ name: 'Read', count: 1, stake: 200, result: null });
  });

  it('SPARK-164 a won bet pays double the stake and earns the first bet badge, and the stake stays gone when it is lost', () => {
    twoHabits();
    useSparkStore.setState({ before: 1000 });
    const had = balanceNow();
    placeBet('a', 1, 200);
    syncHooks();
    expect(hooks().bet.current?.result).toBeNull();
    useHabits.getState().tick('a', SUN, true);
    syncHooks();
    expect(hooks().bet.current?.result).toBe('won');
    expect(balanceNow()).toBeGreaterThanOrEqual(had - 200 + 400);
    expect(useSparkStore.getState().badges?.bet).toBeTruthy();

    // A lost bet: placed the next week and never met.
    useTestClock(`${addDays(SUN, 1)}T09:00`);
    resetSparkSummary();
    const mid = balanceNow();
    useHabits.setState(settled({ ...useHabits.getState() }, {}, addDays(SUN, 1)));
    expect(placeBet('b', 2, 100)).toEqual({ ok: true });
    expect(balanceNow()).toBe(mid - 100);
    const life = summary().lifetime;
    useTestClock(`${addDays(SUN, 8)}T09:00`);
    resetSparkSummary();
    syncHooks();
    const lost = (useSparkStore.getState().bets ?? []).find((b) => b.habitId === 'b');
    expect(lost?.result).toBe('lost');
    expect(summary().lifetime).toBe(life);
  });
});

describe('boss day', () => {
  it('SPARK-165 one day a week is the boss, always the same day, and every stop on time pays +150 and a badge', () => {
    const week = weekOf(SUN);
    expect(bossDay(week)).toBe(bossDay(week));
    const days = new Set(Array.from({ length: 30 }, (_, i) => bossDay(addDays(week, i * 7))));
    expect(days.size).toBeGreaterThan(3);
    for (const k of [0, 1, 2, 3].map((n) => addDays(week, n * 7))) { const b = bossDay(k); expect(b >= k && b <= addDays(k, 6)).toBe(true); }

    const boss = bossDay(week);
    const habit = makeHabit({ id: 'x', time: 360, activeFrom: d(-90), flameFrom: d(-90) });
    useHabits.setState(settled(makeData({ habits: [habit], ticks: [], target: 1 }), {}, boss));
    useTestClock(`${boss}T09:00`);
    resetSparkSummary();
    expect(hooks().boss).toMatchObject({ day: boss, today: true, planned: 1, onTime: 0, done: false });
    useTestClock(`${boss}T06:05`);
    useHabits.getState().tick('x', boss, true);
    expect(hooks().boss).toMatchObject({ onTime: 1, done: true });
    expect(syncHooks().badges).toContain('boss');
    expect(useSparkStore.getState().rewards?.some((r) => r.kind === 'boss' && r.spark === 150)).toBe(true);
    expect(syncHooks().spark).toBe(0);
  });
});

describe('badges', () => {
  it('SPARK-166 the badges are one-time: first story, 10 memories, whole squad, 30 day streak, perfect week, boss, first bet', () => {
    expect(BADGES.map((b) => b.id)).toEqual(['story', 'memories', 'squad', 'streak30', 'perfect', 'boss', 'bet']);
    useStories.setState({ stories: [create({ title: 'T', body: 'B', when: { y: 2026 } as never, people: [], tags: [], media: [], memoryIds: [], journalDays: [] } as never, atMin(d(-2), 600))] } as never);
    expect(hooks().qualified).toContain('story');
    expect(syncHooks().badges).toContain('story');
    const at = useSparkStore.getState().badges?.story;
    expect(at).toBeTruthy();
    expect(syncHooks().badges).not.toContain('story');
    expect(useSparkStore.getState().badges?.story).toBe(at);
  });

  it('SPARK-167 a 30 day streak and a perfect week qualify', () => {
    const habit = makeHabit({ id: 'a', activeFrom: d(-90), flameFrom: d(-90) });
    const ticks = Array.from({ length: 31 }, (_, i) => tickOn('a', d(-i)));
    useHabits.setState(settled(makeData({ habits: [habit], ticks, target: 1 }), {}, SUN));
    expect(hooks().qualified).toEqual(expect.arrayContaining(['streak30', 'perfect']));
    expect(hasPerfectWeek(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])).toBe(true);
    expect(hasPerfectWeek(['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14'])).toBe(false);
  });
});

describe('seasons', () => {
  it('SPARK-170 the date table runs 2026 to 2028, with each season live a week before its first day', () => {
    const ids = new Set(RUNS.map((r) => r.id));
    expect([...ids].sort()).toEqual(Object.keys(SEASONS).sort());
    for (const y of ['2026', '2027', '2028']) expect(RUNS.some((r) => r.id === 'diwali' && r.from.startsWith(y))).toBe(true);
    expect(RUNS.find((r) => r.id === 'newyear' && r.from === '2026-12-20')).toMatchObject({ to: '2027-01-05' });
    expect(liveSeasons('2026-12-16').map((s) => s.id)).toEqual(['christmas', 'newyear']);
    expect(liveSeasons('2026-12-13').map((s) => s.id)).toEqual(['newyear']);
    expect(liveSeasons('2026-12-12')).toEqual([]);
    expect(liveSeasons('2026-12-24').map((s) => s.id)).toEqual(['christmas', 'newyear']);
    expect(liveSeasons('2027-01-06')).toEqual([]);
  });

  it('SPARK-171 the New Year quest counts habits ticked and pays +100 when it is done', () => {
    useTestClock('2026-12-16T10:00');
    resetSparkSummary();
    const habit = makeHabit({ id: 'a', activeFrom: '2026-10-01', flameFrom: '2026-10-01' });
    const days = ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16'];
    useHabits.setState(settled(makeData({ habits: [habit], ticks: days.map((k) => tickOn('a', k)), target: 1 }), {}, '2026-12-16'));
    const s = hooks().seasons.find((x) => x.id === 'newyear')!;
    expect(s).toMatchObject({ id: 'newyear', quest: 20, ticks: 4, done: false, label: 'Tick 20 habits before Jan 5' });
    const habits = Array.from({ length: 6 }, (_, i) => makeHabit({ id: `m${i}`, activeFrom: '2026-10-01', flameFrom: '2026-10-01' }));
    useHabits.setState(settled(makeData({ habits, ticks: days.flatMap((k) => habits.slice(0, 5).map((h) => tickOn(h.id, k))), target: 1 }), {}, '2026-12-16'));
    expect(hooks().seasons.find((x) => x.id === 'newyear')).toMatchObject({ ticks: 20, done: true });
    // The New Year quest pays 100 and the Christmas quest (8 habits) pays 50.
    expect(syncHooks().spark).toBe(150);
    expect(syncHooks().spark).toBe(0);
  });
});

describe('quiet mode and the sample', () => {
  it('SPARK-172 quiet mode is a switch in the store, off by default, and Spark still adds up', () => {
    expect(summary().quiet).toBe(false);
    useSparkStore.getState().setQuiet(true);
    expect(summary().quiet).toBe(true);
    twoHabits();
    const before = summary().earnedToday;
    useHabits.getState().tick('a', SUN, true);
    expect(summary().earnedToday).toBeGreaterThan(before);
  });

  it('SPARK-173 the sample shows a running bet, a badge, a spin and spent Spark, and differs from empty', () => {
    const s = seed(atMin(SUN, 600));
    expect(s).not.toEqual(empty());
    expect(s.bets).toHaveLength(1);
    expect(s.bets![0]).toMatchObject({ name: 'Gym', result: null, stake: 200 });
    expect(Object.keys(s.badges ?? {})).toEqual(['story']);
    expect(s.spent.some((p) => p.item === 'bet')).toBe(true);
    expect(hooksNow()).toBeTruthy();
  });
});

describe('the sample at day one', () => {
  it('SPARK-174 with sample data on, mid December: about eight postcards, a running bet, a season half done, a badge', () => {
    useTestClock('2026-12-16T10:20');
    registry.resetAll();
    resetSparkSummary();
    registry.seedAll(useTestClock('2026-12-16T10:20'));
    const s = summary();
    const h = hooks();
    // eslint-disable-next-line no-console
    expect(s.level.level).toBeGreaterThanOrEqual(7);
    expect(s.level.level).toBeLessThanOrEqual(9);
    expect(h.bet.current).toMatchObject({ name: 'Gym', result: null });
    const ny = h.seasons.find((x) => x.id === 'newyear')!;
    expect(ny.ticks).toBeGreaterThanOrEqual(8);
    expect(ny.ticks).toBeLessThan(20);
    expect(Object.keys(useSparkStore.getState().badges ?? {})).toContain('story');
  });
});
