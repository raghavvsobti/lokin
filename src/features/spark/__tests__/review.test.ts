import '@/features';

import { makeData, makeHabit, range, settled, tickOn } from '@/features/habits/__tests__/helpers';
import { addBoughtFreeze } from '@/features/habits/actions';
import { onTimeDay } from '@/features/habits/earnData';
import { useHabits } from '@/features/habits/store';
import { mainStreak, replay } from '@/features/habits/streak';
import type { BoughtFreeze, HabitTick } from '@/features/habits/types';
import { useSquad } from '@/features/squad/store';
import { DND_MIN_SECS } from '@/features/zen/logic';
import { useZen } from '@/features/zen/store';
import { mergeStore } from '@/lib/cloud/merge';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { stat } from '@/lib/stats';
import { addDays, atMin, madeNear } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';
import { buy, whyNot } from '../actions';
import { payJar, placeBet, shardsToFreeze, spin, syncHooks } from '../hookActions';
import { resetSparkSummary } from '../selectors';
import { ownedOf, useSparkStore, type SparkData } from '../store';

const TODAY = '2026-12-10';
const d = (n: number) => addDays(TODAY, n);
const summary = () => stat('spark.summary')!;

beforeEach(() => {
  useTestClock(`${TODAY}T10:20`);
  registry.resetAll();
  resetSparkSummary();
});

const copyOf = (): SparkData => JSON.parse(JSON.stringify(useSparkStore.getState())) as SparkData;

/** One habit, ticked on these days. Target 1. */
function oneHabit(offsets: number[], over: Parameters<typeof makeHabit>[0] = {}) {
  const h = makeHabit({ id: 'a', name: 'Read', activeFrom: d(-90), flameFrom: d(-90), ...over });
  useHabits.setState(settled(makeData({ habits: [h], ticks: offsets.map((o) => tickOn('a', d(o))), target: 1 })));
  return h;
}

describe('rewards are one record on every phone', () => {
  it('SPARK-203 every reward is stored under its ref, so two phones that give it merge to one', () => {
    oneHabit([-1, 0]);
    useSparkStore.setState({ before: 3000 });
    const give = () => {
      payJar();
      spin();
      syncHooks();
      return copyOf();
    };
    const a = give();
    expect(a.rewards!.length).toBeGreaterThanOrEqual(2);
    for (const r of a.rewards!) expect(r.id).toBe(r.ref);
    // The other phone gives the same rewards an hour later. Different moments, same refs.
    registry.resetAll();
    resetSparkSummary();
    oneHabit([-1, 0]);
    useSparkStore.setState({ before: 3000 });
    useTestClock(`${TODAY}T11:30`);
    const b = give();
    expect(b.rewards!.map((r) => r.ref).sort()).toEqual(a.rewards!.map((r) => r.ref).sort());
    const merged = mergeStore(a, b, true) as SparkData;
    expect(merged.rewards).toHaveLength(a.rewards!.length);
    expect(new Set(merged.rewards!.map((r) => r.id)).size).toBe(merged.rewards!.length);
  });

  it('SPARK-203 a reward saved with a random id by an older version is still counted once per ref', () => {
    const r = { ref: 'jar:2026-12-07', kind: 'jar' as const, spark: 40, shards: 0, day: d(-3), at: 1 };
    useSparkStore.setState({ rewards: [{ ...r, id: 'old-1' }, { ...r, id: 'old-2' }] });
    expect(summary().jar).toBe(40);
  });

  it('SPARK-218 a spin for a day that has not come yet cannot be claimed', () => {
    useSparkStore.getState().reward({ ref: `spin:${d(1)}`, kind: 'spin', spark: 50, shards: 0, day: d(1), at: 1 });
    useSparkStore.getState().reward({ ref: `jar:${d(7)}`, kind: 'jar', spark: 50, shards: 0, day: d(1), at: 1 });
    expect(useSparkStore.getState().rewards).toEqual([]);
    useSparkStore.getState().reward({ ref: `spin:${TODAY}`, kind: 'spin', spark: 5, shards: 0, day: TODAY, at: 1 });
    expect(useSparkStore.getState().rewards).toHaveLength(1);
    // One that already arrived from a phone with a wrong date does not stop today's spin.
    useSparkStore.setState({ rewards: [{ id: `spin:${d(1)}`, ref: `spin:${d(1)}`, kind: 'spin', spark: 50, shards: 0, day: d(1), at: 1 }] });
    oneHabit([-1, 0]);
    expect(spin()).toMatchObject({ ok: true });
  });
});

describe('what is owned is worked out from records', () => {
  it('SPARK-204 a look bought on each of two phones is owned on both once they sync', () => {
    useSparkStore.setState({ before: 5000 });
    expect(buy('sound:pop')).toMatchObject({ ok: true });
    const a = copyOf();
    registry.resetAll();
    resetSparkSummary();
    useSparkStore.setState({ before: 5000 });
    expect(buy('theme:chai')).toMatchObject({ ok: true });
    const b = copyOf();
    // Nothing is stored in `owned` any more, so the two lists cannot overwrite each other.
    expect(a.owned).toEqual([]);
    expect(b.owned).toEqual([]);
    const merged = mergeStore(a, b, true) as SparkData;
    expect(ownedOf(merged).sort()).toEqual(['sound:pop', 'theme:chai']);
    useSparkStore.setState(merged);
    expect(stat('spark.owned')).toEqual(expect.arrayContaining(['sound:pop', 'theme:chai']));
    expect(whyNot('theme:chai')).toBe('You already have it.');
  });

  it('SPARK-204 a mystery box writes its look on the purchase, and a spin gives its look in the reward', () => {
    useSparkStore.setState({ before: 5000 });
    const r = buy('mystery');
    expect(r.ok && r.got).toBeTruthy();
    const got = (r as { got: { id: string } }).got.id;
    const box = useSparkStore.getState().spent[0]!;
    expect(box.look).toBe(got);
    expect(useSparkStore.getState().owned).toEqual([]);
    expect(ownedOf(useSparkStore.getState())).toEqual([got]);
    useSparkStore.setState({ rewards: [{ id: 'spin:x', ref: 'spin:x', kind: 'spin', spark: 0, shards: 0, day: TODAY, at: 1, look: 'sky:rain' }] });
    expect(ownedOf(useSparkStore.getState())).toEqual(expect.arrayContaining([got, 'sky:rain']));
  });

  it('SPARK-204 what an older version stored in owned still counts', () => {
    useSparkStore.setState({ owned: ['bike', 'theme:dusk'] });
    expect(ownedOf(useSparkStore.getState())).toEqual(['bike', 'theme:dusk']);
    useSparkStore.setState({ before: 2000 });
    expect(buy('bike')).toEqual({ ok: false, reason: 'You already have it.' });
    expect(buy('rocket')).toMatchObject({ ok: true });
    expect(ownedOf(useSparkStore.getState())).toEqual(['bike', 'theme:dusk', 'rocket']);
  });
});

describe('freeze shards are used by records', () => {
  const withShards = (n: number) => useSparkStore.setState({ rewards: Array.from({ length: n }, (_, i) => ({ id: `spin:s${i}`, ref: `spin:s${i}`, kind: 'spin' as const, spark: 0, shards: 1, day: d(-1), at: 1 })) });

  it('SPARK-205 turning 5 shards into a freeze writes a freeze record of kind shard and nothing else', () => {
    withShards(7);
    expect(summary().shards).toBe(7);
    expect(shardsToFreeze()).toEqual({ ok: true });
    const h = useHabits.getState();
    expect(h.boughtFreezes).toHaveLength(1);
    expect(h.boughtFreezes![0]).toMatchObject({ kind: 'shard', day: TODAY });
    expect(useSparkStore.getState().shardsUsed).toBe(0);
    expect(summary().shards).toBe(2);
    expect(summary().boughtFreezes).toBe(1);
    expect(shardsToFreeze()).toEqual({ ok: false, reason: 'You need 3 more shards.' });
  });

  it('SPARK-205 two phones that each turned shards into a freeze add up, and older shardsUsed still counts', () => {
    withShards(12);
    shardsToFreeze();
    const a = useHabits.getState().boughtFreezes!;
    registry.resetAll();
    resetSparkSummary();
    withShards(12);
    useTestClock(`${TODAY}T12:00`);
    shardsToFreeze();
    const b = useHabits.getState().boughtFreezes!;
    const merged = mergeStore({ boughtFreezes: a }, { boughtFreezes: b }, true) as { boughtFreezes: BoughtFreeze[] };
    expect(merged.boughtFreezes).toHaveLength(2);
    useHabits.setState({ boughtFreezes: merged.boughtFreezes });
    expect(summary().shards).toBe(2);
    useSparkStore.setState({ shardsUsed: 1 });
    expect(summary().shards).toBe(0);
  });
});

describe('on time is written when the tick is made', () => {
  const tickAt = (hhmm: string, tz?: string) => {
    useTestClock(`${TODAY}T${hhmm}`, tz);
    useHabits.getState().tick('a', TODAY, true);
  };
  const habit = () => useHabits.getState().habits.find((h) => h.id === 'a')!;

  it('SPARK-206 a tick keeps its local minute and on time, and a habit time changed later does not change the bonus', () => {
    useTestClock(`${TODAY}T05:00`);
    oneHabit([-1], { time: 360 });
    tickAt('06:05');
    const t = useHabits.getState().ticks.find((x) => x.habitId === 'a' && x.day === TODAY)!;
    expect(t).toMatchObject({ min: 365, onTime: true });
    expect(summary().onTimeToday).toBe(1);
    const before = summary().week.ontime;
    // Move the habit to the evening: the tick that was on time stays on time.
    useHabits.getState().update('a', { time: 20 * 60 });
    resetSparkSummary();
    expect(summary().onTimeToday).toBe(1);
    expect(summary().week.ontime).toBe(before);
    expect(stat('habits.tickTimes', { from: TODAY, to: TODAY })![TODAY]).toEqual([{ min: 365, onTime: true }]);
  });

  it('SPARK-206 a late tick cannot be made on time by moving the habit to the time it was ticked', () => {
    useTestClock(`${TODAY}T05:00`);
    oneHabit([-1], { time: 360 });
    tickAt('09:00');
    expect(summary().onTimeToday).toBe(0);
    useHabits.getState().update('a', { time: 540 });
    resetSparkSummary();
    expect(summary().onTimeToday).toBe(0);
    expect(summary().week.ontime).toBe(0);
  });

  it('SPARK-207 a change of the phone zone does not change a past bonus', () => {
    useTestClock(`${TODAY}T05:00`, 'Asia/Dubai');
    oneHabit([-1], { time: 360 });
    tickAt('06:05', 'Asia/Dubai');
    const times = () => stat('habits.tickTimes', { from: TODAY, to: TODAY })![TODAY];
    expect(times()).toEqual([{ min: 365, onTime: true }]);
    // Same instant, a zone 9 hours ahead: the clock on the wall says 15:05, the tick still says 06:05 on time.
    useSettings.setState({ travelTime: false, homeTz: 'Pacific/Auckland' } as never);
    resetSparkSummary();
    expect(times()).toEqual([{ min: 365, onTime: true }]);
    useSettings.setState({ travelTime: false, homeTz: 'America/Los_Angeles' } as never);
    resetSparkSummary();
    expect(times()).toEqual([{ min: 365, onTime: true }]);
  });

  it('SPARK-208 a tick from before the flag existed earns no on-time bonus, and ticks made for another day have no minute', () => {
    useTestClock(`${TODAY}T05:00`);
    const h = makeHabit({ id: 'a', time: 360, activeFrom: d(-90), flameFrom: d(-90) });
    const old = { ...tickOn('a', TODAY), createdAt: atMin(TODAY, 365) } as HabitTick;
    useHabits.setState(settled(makeData({ habits: [h], ticks: [tickOn('a', d(-1)), old], target: 1 })));
    expect(stat('habits.tickTimes', { from: TODAY, to: TODAY })![TODAY]).toEqual([{ min: 365, onTime: false }]);
    useTestClock(`${TODAY}T10:00`);
    resetSparkSummary();
    expect(summary().onTimeToday).toBe(0);
    expect(summary().week.ontime).toBe(0);
    // A tick made today for yesterday is not on time and has no minute.
    useHabits.getState().tick('a', d(-2), true, 'backfill');
    const late = useHabits.getState().ticks.find((x) => x.day === d(-2))!;
    expect(late.min).toBeUndefined();
    expect(late.onTime).toBeUndefined();
    expect(habit().time).toBe(360);
  });

  it('SPARK-208 boss day reads the closed day from its snapshot, so editing habits later changes nothing', () => {
    const base = { activeFrom: d(-90), flameFrom: d(-90) };
    const x = makeHabit({ id: 'x', time: 360, order: 0, ...base });
    const y = makeHabit({ id: 'y', time: 420, order: 1, ...base });
    const on = (id: string, min: number) => create<HabitTick>({ habitId: id, day: d(-1), source: 'tap', min, onTime: true }, atMin(d(-1), min));
    useHabits.setState(settled(makeData({ habits: [x, y], ticks: [on('x', 360), on('y', 425), tickOn('x', d(-2)), tickOn('y', d(-2))], target: 'all' })));
    const read = () => onTimeDay(useHabits.getState(), d(-1), {});
    expect(read()).toEqual({ planned: 2, onTime: 2 });
    // The habit is paused on weekdays, archived, and the live list now plans nothing that day.
    useHabits.getState().update('y', { days: [false, false, false, false, false, false, false] });
    useHabits.getState().archive('x');
    expect(read()).toEqual({ planned: 2, onTime: 2 });
    expect(stat('habits.onTimeDay', d(-1))).toEqual({ planned: 2, onTime: 2 });
  });
});

describe('a streak is saved only by what was bought for it', () => {
  const bought = (day: string, kind?: BoughtFreeze['kind']): BoughtFreeze => create<BoughtFreeze>({ day, ...(kind ? { kind } : null) }, 0);
  /** One habit, target 1, ticked on these offsets, closed through yesterday. */
  const history = (offsets: number[]) => settled(makeData({ habits: [makeHabit({ id: 'a' })], ticks: offsets.map((o) => tickOn('a', d(o))), target: 1 }));

  it('SPARK-209 a plain freeze bought today does not bring back yesterday, and waits in hand', () => {
    const data = history([-7, -6, -5, -4, -3, -2]);
    const r = replay(data.snapshots, [bought(TODAY)]);
    expect(r.status.get(d(-1))).toBe('missed');
    expect(r.current).toBe(0);
    expect(r.bought).toBe(1);
    // Bought through the shop, the same.
    useHabits.setState(data);
    useSparkStore.setState({ before: 2000 });
    expect(buy('freeze')).toMatchObject({ ok: true });
    const s = useHabits.getState();
    expect(replay(s.snapshots, s.boughtFreezes).status.get(d(-1))).toBe('missed');
  });

  it('SPARK-209 a freeze guards a missed day on or after the day it was bought', () => {
    // Missed d(-1). A freeze from d(-1) covers it, one from d(-3) is in hand by then and covers it too.
    const data = history([-7, -6, -5, -4, -3, -2]);
    expect(replay(data.snapshots, [bought(d(-1))]).status.get(d(-1))).toBe('frozen');
    expect(replay(data.snapshots, [bought(d(-3))]).status.get(d(-1))).toBe('frozen');
    // A freeze bought after a break that has since been followed by a lit day never reaches back.
    const healed = history([-9, -8, -7, -6, -4, -3, -2, -1]);
    expect(replay(healed.snapshots, [bought(d(-3))]).status.get(d(-5))).toBe('missed');
  });

  it('SPARK-210 a repair brings back the break of yesterday, bought today or on the day of the break', () => {
    const data = history([-7, -6, -5, -4, -3, -2]);
    for (const day of [TODAY, d(-1)]) {
      const r = replay(data.snapshots, [bought(day, 'repair')]);
      expect(r.status.get(d(-1))).toBe('frozen');
      expect(r.current).toBe(6);
      expect(r.bought).toBe(0);
    }
    useHabits.setState(data);
    useSparkStore.setState({ before: 3000 });
    expect(buy('repair')).toMatchObject({ ok: true });
    expect(mainStreak(useHabits.getState(), {}, TODAY).n).toBe(6);
  });

  it('SPARK-211 a break three days old cannot be brought back by anything bought today', () => {
    const data = history([-9, -8, -7, -6, -5, -4]);
    const everything = [bought(TODAY), bought(TODAY), bought(TODAY), bought(TODAY, 'repair'), bought(TODAY, 'repair'), bought(TODAY, 'shard')];
    const r = replay(data.snapshots, everything);
    for (const k of [d(-3), d(-2), d(-1)]) expect(r.status.get(k)).toBe('missed');
    expect(r.current).toBe(0);
    // And a repair never saves more than the one day it is for.
    const two = history([-7, -6, -5, -4, -3]);
    expect(replay(two.snapshots, [bought(TODAY, 'repair')]).status.get(d(-1))).toBe('missed');
    expect(replay(two.snapshots, [bought(d(-1), 'repair')]).status.get(d(-2))).toBe('missed');
    useHabits.setState(data);
    useSparkStore.setState({ before: 5000 });
    expect(buy('repair')).toEqual({ ok: false, reason: 'There is no broken streak to repair.' });
  });

  it('SPARK-211 a repair is not a freeze in hand: it saves its day or it is gone', () => {
    const data = history(range(-1, -8));
    const r = replay(data.snapshots, [bought(TODAY, 'repair')]);
    expect(r.bought).toBe(0);
    const shop = replay(data.snapshots, [bought(TODAY, 'shard')]);
    expect(shop.bought).toBe(1);
    addBoughtFreeze('shard');
    expect(useHabits.getState().boughtFreezes![0]!.kind).toBe('shard');
  });
});

describe('small rules', () => {
  it('SPARK-214 the filled in bonus is counted on the day a birthday or phone was first filled, and edits never move it', () => {
    const id = useSquad.getState().addPerson({ name: 'Asha', rel: 'Friend' });
    const people = () => useSquad.getState().people.find((p) => p.id === id)!;
    expect(people().filledAt).toBeUndefined();
    expect(stat('squad.sparkPeople', { from: d(-5), to: d(5) })).toEqual({ [TODAY]: { added: 1, filled: 0, talk: 0 } });
    useTestClock(`${d(1)}T10:00`);
    useSquad.getState().updatePerson(id, { phone: '+971500000000' });
    expect(people().filledAt).toBe(people().updatedAt);
    const first = people().filledAt!;
    useTestClock(`${d(3)}T10:00`);
    useSquad.getState().updatePerson(id, { phone: '+971500000001', note: 'Changed' });
    useSquad.getState().updatePerson(id, { birthday: { d: 3, m: 4 } });
    expect(people().filledAt).toBe(first);
    expect(stat('squad.sparkPeople', { from: d(-5), to: d(5) })).toEqual({ [TODAY]: { added: 1, filled: 0, talk: 0 }, [d(1)]: { added: 0, filled: 1, talk: 0 } });
  });

  it('SPARK-214 a person made with a birthday is filled when made, one from an older save is not owed the bonus', () => {
    const id = useSquad.getState().addPerson({ name: 'Mo', rel: 'Friend', birthday: { d: 1, m: 2 } });
    expect(useSquad.getState().people.find((p) => p.id === id)!.filledAt).toBe(useSquad.getState().people.find((p) => p.id === id)!.createdAt);
    const old = create<(typeof useSquad extends { getState(): { people: (infer P)[] } } ? P : never)>({ name: 'Old', rel: 'Friend', everyDays: null, phone: '+1' } as never, atMin(d(-5), 600));
    useSquad.setState({ people: [...useSquad.getState().people, old] });
    useSquad.getState().updatePerson(old.id, { note: 'edited' });
    expect(useSquad.getState().people.find((p) => p.id === old.id)!.filledAt).toBeUndefined();
    expect(stat('squad.sparkPeople', { from: d(-10), to: d(5) })![TODAY]).toMatchObject({ added: 1, filled: 1 });
  });

  it('SPARK-216 Zen with Do Not Disturb pays only for a session of 5 minutes or more under it', () => {
    expect(DND_MIN_SECS).toBe(300);
    const dnd = () => stat('zen.dndDays', { from: d(-1), to: TODAY });
    // Many short listens add up past 5 minutes, but no one session was 5 minutes long.
    for (let i = 0; i < 4; i++) useZen.getState().credit(atMin(TODAY, 540 + i * 10), 120, true);
    expect(useZen.getState().log[0]).toMatchObject({ dnd: true, dndMax: 120, secs: 480 });
    expect(dnd()).toEqual([]);
    useZen.getState().credit(atMin(TODAY, 600), 299, true);
    expect(dnd()).toEqual([]);
    useZen.getState().credit(atMin(TODAY, 620), 300, true);
    expect(dnd()).toEqual([TODAY]);
    // A day that only carries the old flag does not pay.
    useZen.setState({ log: [{ ...useZen.getState().log[0]!, dndMax: undefined }] });
    expect(dnd()).toEqual([]);
  });

  it('SPARK-217 one bet a week even when two phones place one, and the stake is taken once', () => {
    oneHabit([-1], { days: [true, true, true, true, true, true, true] });
    useSparkStore.setState({ before: 2000 });
    expect(placeBet('a', 1, 200)).toEqual({ ok: true });
    const a = copyOf();
    registry.resetAll();
    resetSparkSummary();
    oneHabit([-1]);
    useSparkStore.setState({ before: 2000 });
    useTestClock(`${TODAY}T14:00`);
    expect(placeBet('a', 1, 300)).toEqual({ ok: true });
    const b = copyOf();
    const merged = mergeStore(a, b, true) as SparkData;
    expect(merged.bets).toHaveLength(1);
    expect(merged.spent.filter((p) => p.item === 'bet')).toHaveLength(1);
    useSparkStore.setState(merged);
    expect(placeBet('a', 1, 100)).toEqual({ ok: false, reason: 'You already have a bet this week.' });
  });

  it('SPARK-219 madeNear lives in the time module and keeps its rule', () => {
    expect(madeNear(TODAY, atMin(TODAY, 600))).toBe(true);
    expect(madeNear(TODAY, atMin(d(1), 600))).toBe(true);
    expect(madeNear(TODAY, atMin(d(2), 600))).toBe(false);
    expect(madeNear(TODAY, atMin(d(-2), 600))).toBe(false);
  });
});
