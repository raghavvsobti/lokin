import { addDays } from '@/lib/time';

import { blankInput, earned, earnedOver, KINDS, MULTIPLIERS, windowOf, type EarnInput, type FlameState } from '../earn';

const TODAY = '2026-12-10';
const d = (n: number) => addDays(TODAY, n);

/** A one day input: today's data and nothing else. */
const one = (over: Partial<EarnInput>): EarnInput => ({ ...blankInput(), ...over });
const todayOf = (input: EarnInput) => earned(input, TODAY).byDay[TODAY] ?? 0;
const flame = (days: Record<string, FlameState>, runBefore = 0, prev: FlameState | null = null) => ({ days, runBefore, prev });

describe('earning rules', () => {
  it('SPARK-01 each habit tick is worth 10', () => {
    expect(todayOf(one({ ticks: { [TODAY]: 1 } }))).toBe(10);
    expect(todayOf(one({ ticks: { [TODAY]: 3 } }))).toBe(30);
  });

  it('SPARK-02 a stop with every step done adds 5', () => {
    expect(todayOf(one({ ticks: { [TODAY]: 1 }, steps: { [TODAY]: 1 } }))).toBe(15);
    expect(todayOf(one({ steps: { [TODAY]: 2 } }))).toBe(10);
  });

  it('SPARK-03 a lit flame adds 20', () => {
    expect(todayOf(one({ flame: flame({ [TODAY]: 'lit' }) }))).toBe(20);
    expect(todayOf(one({ flame: flame({ [TODAY]: 'open' }) }))).toBe(0);
    expect(todayOf(one({ flame: flame({ [TODAY]: 'rest' }) }))).toBe(0);
  });

  it('SPARK-04 water goal, check-in, journal page: 5 each', () => {
    expect(todayOf(one({ water: [TODAY] }))).toBe(5);
    expect(todayOf(one({ checkin: [TODAY] }))).toBe(5);
    expect(todayOf(one({ journal: [TODAY] }))).toBe(5);
  });

  it('SPARK-05 a Zen day and a gym day are worth 10 each', () => {
    expect(todayOf(one({ zen: [TODAY] }))).toBe(10);
    expect(todayOf(one({ gym: [TODAY] }))).toBe(10);
  });

  it('SPARK-06 a logged call is worth 5, up to 3 a day', () => {
    expect(todayOf(one({ calls: { [TODAY]: 1 } }))).toBe(5);
    expect(todayOf(one({ calls: { [TODAY]: 9 } }))).toBe(15);
  });

  it('SPARK-07 memories and stories are 5 each, 2 a day for each kind', () => {
    expect(todayOf(one({ memories: { [TODAY]: 1 } }))).toBe(5);
    expect(todayOf(one({ memories: { [TODAY]: 5 } }))).toBe(10);
    expect(todayOf(one({ stories: { [TODAY]: 5 } }))).toBe(10);
    expect(todayOf(one({ memories: { [TODAY]: 5 }, stories: { [TODAY]: 5 } }))).toBe(20);
  });

  it('SPARK-08 the multiplier is x1.1 from 7 days, x1.25 from 30 and x1.5 from 100, rounded down', () => {
    expect(MULTIPLIERS.map((m) => m.from)).toEqual([100, 30, 7]);
    const at = (runBefore: number) => todayOf(one({ ticks: { [TODAY]: 1 }, flame: flame({ [TODAY]: 'lit' }, runBefore) }));
    // 10 + 20 = 30 on the day, the streak counts the day itself
    expect(at(0)).toBe(30);
    expect(at(5)).toBe(30);
    expect(at(6)).toBe(33);
    expect(at(28)).toBe(33);
    expect(at(29)).toBe(37);
    expect(at(98)).toBe(37);
    expect(at(99)).toBe(45);
    // 5 * 1.1 = 5.5 rounds down to 5
    expect(todayOf(one({ water: [TODAY], flame: flame({ [TODAY]: 'open' }, 7) }))).toBe(5);
  });

  it('SPARK-09 the multiplier comes up in the streak kind and the kinds add up to the total', () => {
    const r = earned(one({ ticks: { [TODAY]: 1 }, flame: flame({ [TODAY]: 'lit' }, 6) }), TODAY);
    expect(r.byKind.streak).toBe(3);
    expect(r.byKind.habits).toBe(10);
    expect(r.byKind.flame).toBe(20);
    expect(KINDS.reduce((n, k) => n + r.byKind[k], 0)).toBe(r.total);
  });

  it('SPARK-10 a streak runs through rest and frozen days and ends on a missed day', () => {
    const days: Record<string, FlameState> = { [d(-3)]: 'lit', [d(-2)]: 'rest', [d(-1)]: 'frozen', [TODAY]: 'lit' };
    const r = earned(one({ flame: flame(days, 5) }), TODAY);
    // run 6 on the first day, rest and frozen days keep it, today is the 7th lit day
    expect(r.byDay[d(-3)]).toBe(20);
    expect(r.byDay[TODAY]).toBe(22);
    const broken = earned(one({ flame: flame({ [d(-1)]: 'missed', [TODAY]: 'lit' }, 20) }), TODAY);
    expect(broken.byDay[TODAY]).toBe(20);
  });

  it('SPARK-11 the first tick after a missed day earns double', () => {
    const both = (prev: FlameState | null) => todayOf(one({ ticks: { [TODAY]: 2 }, flame: flame({ [TODAY]: 'open' }, 0, prev) }));
    expect(both('missed')).toBe(30);
    expect(both('frozen')).toBe(20);
    expect(both('rest')).toBe(20);
    expect(both('lit')).toBe(20);
    // a missed day inside the range counts the same
    const r = earned(one({ ticks: { [TODAY]: 1 }, flame: flame({ [d(-1)]: 'missed', [TODAY]: 'open' }) }), TODAY);
    expect(r.byDay[TODAY]).toBe(20);
    // no tick, no bonus
    expect(todayOf(one({ flame: flame({ [TODAY]: 'open' }, 0, 'missed') }))).toBe(0);
  });

  it('SPARK-12 a double Spark day doubles that day only', () => {
    const input = one({ ticks: { [d(-1)]: 1, [TODAY]: 1 }, boostDays: [TODAY] });
    const r = earned(input, TODAY);
    expect(r.byDay[d(-1)]).toBe(10);
    expect(r.byDay[TODAY]).toBe(20);
    expect(r.byKind.boost).toBe(10);
  });

  it('SPARK-13 the window is the last 365 days', () => {
    expect(windowOf(TODAY)).toEqual({ from: d(-364), to: TODAY });
    const input = one({ ticks: { [d(-365)]: 1, [d(-364)]: 1 } });
    expect(earned(input, TODAY).total).toBe(10);
  });

  it('SPARK-14 the same data gives the same Spark however many times it runs', () => {
    const input = one({ ticks: { [TODAY]: 2 }, water: [TODAY], flame: flame({ [TODAY]: 'lit' }, 10) });
    expect(earned(input, TODAY)).toEqual(earned(input, TODAY));
    expect(earnedOver(input, windowOf(TODAY)).total).toBe(earned(input, TODAY).total);
  });
});
