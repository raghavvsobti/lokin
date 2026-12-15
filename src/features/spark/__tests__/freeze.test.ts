import { makeData, makeHabit, range, settled, tickOn, TODAY } from '@/features/habits/__tests__/helpers';
import { MAX_BOUGHT, mainStreak, replay } from '@/features/habits/streak';
import type { BoughtFreeze, HabitsData } from '@/features/habits/types';
import { create } from '@/lib/record';
import { addDays } from '@/lib/time';

const d = (n: number) => addDays(TODAY, n);
const bought = (day: string): BoughtFreeze => create<BoughtFreeze>({ day }, 0);

/** One habit, target 1, ticked on these offsets. */
function history(offsets: number[]): HabitsData {
  const h = makeHabit({ id: 'a' });
  return settled(makeData({ habits: [h], ticks: offsets.map((o) => tickOn('a', d(o))), target: 1 }));
}

describe('bought streak freezes in the replay', () => {
  it('SPARK-80 with none bought the replay is what it was', () => {
    const data = history(range(-1, -8));
    const r = replay(data.snapshots);
    expect(r.freezes).toBe(1);
    expect(r.earned).toBe(1);
    expect(r.bought).toBe(0);
    expect(replay(data.snapshots, [])).toEqual(r);
  });

  it('SPARK-81 a freeze bought on the day that was missed saves it', () => {
    // Lit 6 days, yesterday missed. Bought yesterday, while it was still open.
    const data = history([-7, -6, -5, -4, -3, -2]);
    expect(replay(data.snapshots).status.get(d(-1))).toBe('missed');
    const r = replay(data.snapshots, [bought(d(-1))]);
    expect(r.status.get(d(-1))).toBe('frozen');
    expect(r.current).toBe(6);
    expect(r.bought).toBe(0);
    expect(mainStreak({ ...data, boughtFreezes: [bought(d(-1))] }, {}, TODAY).n).toBe(6);
  });

  it('SPARK-82 a freeze bought after a later lit day cannot reach back over a break', () => {
    // Missed d(-5), then lit again d(-4) to d(-2), missed yesterday. Bought yesterday.
    const data = history([-9, -8, -7, -6, -4, -3, -2]);
    const r = replay(data.snapshots, [bought(d(-1))]);
    expect(r.status.get(d(-5))).toBe('missed');
    expect(r.status.get(d(-1))).toBe('frozen');
  });

  it('SPARK-83 a freeze counts from the day it was bought, not before', () => {
    // Missed d(-5), lit again from d(-4). Bought on d(-3): too late for d(-5).
    const data = history([-9, -8, -7, -6, -4, -3, -2, -1]);
    const r = replay(data.snapshots, [bought(d(-3))]);
    expect(r.status.get(d(-5))).toBe('missed');
    expect(r.bought).toBe(1);
    // Bought on d(-5), the day it was missed: saved.
    const early = replay(data.snapshots, [bought(d(-5))]);
    expect(early.status.get(d(-5))).toBe('frozen');
    expect(early.bought).toBe(0);
  });

  it('SPARK-84 earned freezes are spent first and the bought one stays in hand', () => {
    // 7 lit days earn one freeze, then one day missed.
    const data = history([-9, -8, -7, -6, -5, -4, -3, -1]);
    const r = replay(data.snapshots, [bought(d(-9))]);
    expect(r.status.get(d(-2))).toBe('frozen');
    expect(r.earned).toBe(0);
    expect(r.bought).toBe(1);
    expect(r.freezes).toBe(1);
  });

  it('SPARK-85 two missed days need two freezes, all or nothing', () => {
    const data = history([-6, -5, -4, -3]);
    // d(-2) and d(-1) missed
    const one = replay(data.snapshots, [bought(d(-2))]);
    expect(one.status.get(d(-1))).toBe('missed');
    expect(one.bought).toBe(1);
    const two = replay(data.snapshots, [bought(d(-2)), bought(d(-2))]);
    expect(two.status.get(d(-1))).toBe('frozen');
    expect(two.status.get(d(-2))).toBe('frozen');
    expect(two.bought).toBe(0);
  });

  it('SPARK-86 a deleted bought freeze does not count', () => {
    const data = history([-7, -6, -5, -4, -3, -2]);
    const gone = { ...bought(TODAY), deletedAt: 5 };
    expect(replay(data.snapshots, [gone]).status.get(d(-1))).toBe('missed');
  });

  it('SPARK-87 the cap on bought freezes in hand is 3', () => {
    expect(MAX_BOUGHT).toBe(3);
  });
});
