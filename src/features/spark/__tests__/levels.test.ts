import { levelOf, nameOf, needFor, progress, tierLabel } from '../levels';

describe('levels', () => {
  it('SPARK-20 level n needs 50 * n * (n + 1): 100, 300, 600', () => {
    expect([1, 2, 3, 4].map(needFor)).toEqual([100, 300, 600, 1000]);
    expect(levelOf(0)).toBe(0);
    expect(levelOf(99)).toBe(0);
    expect(levelOf(100)).toBe(1);
    expect(levelOf(299)).toBe(1);
    expect(levelOf(300)).toBe(2);
    expect(levelOf(599)).toBe(2);
    expect(levelOf(600)).toBe(3);
    expect(levelOf(-40)).toBe(0);
  });

  it('SPARK-21 levelOf agrees with needFor at every threshold up to level 200', () => {
    for (let n = 1; n <= 200; n++) {
      expect({ n, at: levelOf(needFor(n)) }).toEqual({ n, at: n });
      expect({ n, below: levelOf(needFor(n) - 1) }).toEqual({ n, below: n - 1 });
    }
  });

  it('SPARK-22 names go by bands of 5 levels: Spark, Ember, Flame, Blaze, Bonfire, Sun, Star, then Star 2', () => {
    expect([0, 4].map(nameOf)).toEqual(['Spark', 'Spark']);
    expect([5, 9].map(nameOf)).toEqual(['Ember', 'Ember']);
    expect([10, 15, 20, 25, 30].map(nameOf)).toEqual(['Flame', 'Blaze', 'Bonfire', 'Sun', 'Star']);
    expect([35, 40, 50].map(nameOf)).toEqual(['Star 2', 'Star 3', 'Star 5']);
    expect(tierLabel(7)).toBe('Ember 3');
    expect(tierLabel(0)).toBe('Spark 1');
  });

  it('SPARK-23 progress gives the level, how far into it and the percent', () => {
    expect(progress(0)).toEqual({ level: 0, name: 'Spark', into: 0, need: 100, pct: 0 });
    expect(progress(150)).toEqual({ level: 1, name: 'Spark', into: 50, need: 200, pct: 25 });
    expect(progress(300)).toEqual({ level: 2, name: 'Spark', into: 0, need: 300, pct: 0 });
    expect(progress(2340).level).toBe(6);
    expect(progress(2340).name).toBe('Ember');
  });
});
