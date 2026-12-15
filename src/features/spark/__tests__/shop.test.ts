import '@/features';

import { empty as habitsEmpty, useHabits } from '@/features/habits/store';
import { makeData, makeHabit, range, settled, tickOn, TODAY } from '@/features/habits/__tests__/helpers';
import { mainStreak, replay } from '@/features/habits/streak';
import { registry } from '@/lib/registry';
import { stat } from '@/lib/stats';
import { addDays } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { balanceNow, buy, rollWindow, whyNot } from '../actions';
import { FREEZE_CAP, isOpen, ITEMS } from '../items';
import { boostDaysOf, ownedOf, useSparkStore } from '../store';

const d = (n: number) => addDays(TODAY, n);
const summary = () => stat('spark.summary')!;

/** One habit, ticked on the given offsets (0 is today). Target 1, so a tick lights the flame. */
function setHabits(offsets: number[]) {
  const habit = makeHabit({ id: 'a', activeFrom: d(-400), flameFrom: d(-400) });
  const data = settled(makeData({ habits: [habit], ticks: offsets.map((o) => tickOn('a', d(o))), target: 1 }));
  useHabits.setState(data);
}

beforeEach(() => {
  useTestClock(`${TODAY}T10:20`);
  registry.resetAll();
});

describe('Spark from real data', () => {
  it('SPARK-40 a tick earns 10 and the lit flame 20, and unticking takes it back', () => {
    // Yesterday was lit, so today's first tick is no comeback.
    setHabits([-1]);
    const base = summary().lifetime;
    expect(summary().earnedToday).toBe(0);
    useHabits.getState().tick('a', TODAY, true);
    expect(summary().earnedToday).toBe(30);
    expect(summary().lifetime).toBe(base + 30);
    useHabits.getState().tick('a', TODAY, false);
    expect(summary().earnedToday).toBe(0);
    expect(summary().lifetime).toBe(base);
  });

  it('SPARK-41 the balance is lifetime less spent and never shows below 0', () => {
    useSparkStore.setState({ before: 200 });
    expect(summary().balance).toBe(200);
    useSparkStore.getState().spend('freeze', 250, 1);
    expect(summary().spent).toBe(250);
    expect(summary().balance).toBe(0);
    expect(summary().lifetime).toBe(200);
  });

  it('SPARK-42 the week lists Spark by kind', () => {
    setHabits([0, -1]);
    const w = summary().week;
    // Yesterday came after a missed day, so its tick is a comeback and worth 20.
    expect(w.habits).toBe(30);
    expect(w.flame).toBe(40);
    expect(summary().weekTotal).toBe(70);
  });

  it('SPARK-43 the level comes from lifetime Spark', () => {
    useSparkStore.setState({ before: 2340 });
    expect(summary().level).toMatchObject({ level: 6, name: 'Ember' });
  });
});

describe('the shop', () => {
  it('SPARK-50 a buy is refused when the balance is short, and nothing is taken', () => {
    useSparkStore.setState({ before: 100 });
    expect(whyNot('freeze')).toBe('You need 300 more Spark.');
    const r = buy('freeze');
    expect(r).toEqual({ ok: false, reason: 'You need 300 more Spark.' });
    expect(useSparkStore.getState().spent).toEqual([]);
    expect(useHabits.getState().boughtFreezes ?? []).toEqual([]);
    expect(balanceNow()).toBe(100);
  });

  it('SPARK-51 a bought freeze takes its price and waits for a future missed day, it does not revive yesterday', () => {
    // Lit three days, then yesterday missed. Today is still open.
    setHabits([-4, -3, -2]);
    useSparkStore.setState({ before: 1000 });
    const had = balanceNow();
    const before = useHabits.getState();
    expect(replay(before.snapshots, before.boughtFreezes).status.get(d(-1))).toBe('missed');
    expect(mainStreak(before, {}, TODAY).n).toBe(0);
    const r = buy('freeze');
    expect(r.ok).toBe(true);
    const s = useHabits.getState();
    expect(s.boughtFreezes).toHaveLength(1);
    const rep = replay(s.snapshots, s.boughtFreezes);
    expect(rep.status.get(d(-1))).toBe('missed');
    expect(rep.frozen).toEqual([]);
    expect(rep.bought).toBe(1);
    expect(mainStreak(s, {}, TODAY).n).toBe(0);
    expect(balanceNow()).toBe(had - 400);
  });

  it('SPARK-52 a freeze bought with nothing to save waits in hand and does not expire', () => {
    setHabits(range(-1, -3));
    useSparkStore.setState({ before: 1000 });
    buy('freeze');
    const s = useHabits.getState();
    expect(replay(s.snapshots, s.boughtFreezes).freezes).toBe(1);
    expect(replay(s.snapshots, s.boughtFreezes).bought).toBe(1);
    expect(stat('habits.freezes')).toEqual({ earned: 0, bought: 1 });
    expect(summary().boughtFreezes).toBe(1);
  });

  it('SPARK-53 no more than 3 bought freezes can wait in hand', () => {
    setHabits(range(-1, -3));
    useSparkStore.setState({ before: 5000 });
    for (let i = 0; i < FREEZE_CAP; i++) expect(buy('freeze').ok).toBe(true);
    const r = buy('freeze');
    expect(r).toEqual({ ok: false, reason: 'You already hold 3 bought freezes.' });
    expect(useHabits.getState().boughtFreezes).toHaveLength(3);
    expect(useSparkStore.getState().spent).toHaveLength(3);
  });

  it('SPARK-54 bought freezes come on top of the 2 earned ones', () => {
    // 21 lit days earn the 2 freezes (a third is lost at the cap). Then 3 are bought.
    setHabits(range(-1, -21));
    useSparkStore.setState({ before: 5000 });
    for (let i = 0; i < 3; i++) buy('freeze');
    const s = useHabits.getState();
    const rep = replay(s.snapshots, s.boughtFreezes);
    expect(rep.earned).toBe(2);
    expect(rep.bought).toBe(3);
    expect(rep.freezes).toBe(5);
  });

  it('SPARK-55 a double Spark day counts tomorrow twice, one at a time', () => {
    useSparkStore.setState({ before: 1000 });
    expect(buy('boost').ok).toBe(true);
    const st = useSparkStore.getState();
    expect(st.boostDay).toBe(d(1));
    expect(boostDaysOf(st)).toEqual([d(1)]);
    expect(buy('boost')).toEqual({ ok: false, reason: 'A double Spark day is already lined up.' });
    expect(summary().boostToday).toBe(false);
  });

  it('SPARK-56 a double Spark day earns twice on the day', () => {
    setHabits([-1, 0]);
    useSparkStore.setState({ spent: [{ id: 'x', item: 'boost', cost: 150, at: 1, day: TODAY }], boostDay: TODAY });
    expect(summary().boostToday).toBe(true);
    expect(summary().earnedToday).toBe(60);
  });

  it('SPARK-57 a traveler or a mark is locked until it is bought, then it stays open', () => {
    expect(isOpen([], 'runner')).toBe(true);
    expect(isOpen([], 'car')).toBe(true);
    expect(isOpen([], 'flame')).toBe(true);
    for (const id of ['bike', 'rocket', 'auto', 'star', 'heart']) expect(isOpen([], id)).toBe(false);
    useSparkStore.setState({ before: 2000 });
    expect(buy('bike').ok).toBe(true);
    expect(isOpen(ownedOf(useSparkStore.getState()), 'bike')).toBe(true);
    expect(isOpen(ownedOf(useSparkStore.getState()), 'rocket')).toBe(false);
    expect(buy('bike')).toEqual({ ok: false, reason: 'You already have it.' });
    expect(balanceNow()).toBe(1600);
  });

  it('SPARK-58 the shop sells what was promised at the promised price (the freeze is 400 since round 2)', () => {
    const price = Object.fromEntries(ITEMS.map((i) => [i.id, i.cost]));
    expect({ freeze: price.freeze, boost: price.boost, bike: price.bike, rocket: price.rocket, auto: price.auto, star: price.star, heart: price.heart }).toEqual({ freeze: 400, boost: 150, bike: 400, rocket: 800, auto: 600, star: 200, heart: 200 });
  });
});

describe('the 365 day window', () => {
  it('SPARK-60 the first open only marks where the window stands', () => {
    setHabits([-1]);
    expect(rollWindow(TODAY)).toBe(0);
    expect(useSparkStore.getState().rolled).toBe(d(-365));
    expect(useSparkStore.getState().before).toBe(0);
    expect(rollWindow(TODAY)).toBe(0);
  });

  it('SPARK-61 a day that leaves the window moves into before and lifetime stays the same', () => {
    // Ticked 364 days ago: the oldest day inside the window today. Each first tick after a gap is a comeback.
    setHabits([-364, -363, 0]);
    rollWindow(TODAY);
    const lifetime = summary().lifetime;
    expect(lifetime).toBe(110);
    // A day later it is out of the window.
    useTestClock(`${d(1)}T10:20`);
    expect(stat('spark.summary')!.lifetime).toBe(70);
    const moved = rollWindow(d(1));
    expect(moved).toBe(40);
    expect(useSparkStore.getState().before).toBe(40);
    expect(stat('spark.summary')!.lifetime).toBe(110);
    // Running again changes nothing.
    expect(rollWindow(d(1))).toBe(0);
    expect(stat('spark.summary')!.lifetime).toBe(110);
  });

  it('SPARK-62 after a long break every day that left is rolled in one go', () => {
    setHabits([-364, -360, -2]);
    rollWindow(TODAY);
    useTestClock(`${d(10)}T10:20`);
    rollWindow(d(10));
    expect(useSparkStore.getState().before).toBe(80);
    expect(stat('spark.summary')!.lifetime).toBe(120);
    expect(useSparkStore.getState().rolled).toBe(d(10 - 365));
  });

  it('SPARK-63 a day rolled in keeps its streak bonus', () => {
    // 8 lit days in a row, the last one 364 days ago: the 7th and 8th earn x1.1.
    const offs = range(-364, -371);
    setHabits(offs);
    rollWindow(TODAY);
    const lifetime = summary().lifetime;
    useTestClock(`${d(3)}T10:20`);
    rollWindow(d(3));
    expect(stat('spark.summary')!.lifetime).toBe(lifetime);
  });
});

describe('the store', () => {
  it('SPARK-70 data is versioned, starts empty and seeds a sample', () => {
    expect(habitsEmpty().boughtFreezes ?? []).toEqual([]);
    expect(useSparkStore.getState().spent).toEqual([]);
    registry.get('spark')!.applySeed(Date.now());
    expect(useSparkStore.getState().spent.length).toBeGreaterThan(0);
  });
});
