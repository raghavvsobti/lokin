import { KEEP, usageLine, usageRun, withDay } from '../logic';

const D = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;

describe('app use run', () => {
  it('USE-01 counts days in a row up to today', () => {
    expect(usageRun([D(14), D(15), D(16)], D(16))).toMatchObject({ run: 3, best: 3, total: 3, today: true });
  });
  it('USE-02 before today is marked, the run still stands from yesterday', () => {
    expect(usageRun([D(14), D(15)], D(16))).toMatchObject({ run: 2, today: false });
  });
  it('USE-03 a missed day ends the run, and the best run stays', () => {
    const u = usageRun([D(1), D(2), D(3), D(4), D(10), D(11)], D(11));
    expect(u.run).toBe(2);
    expect(u.best).toBe(4);
  });
  it('USE-04 a stored best and total are never lowered', () => {
    expect(usageRun([D(16)], D(16), 31, 96)).toMatchObject({ run: 1, best: 31, total: 96 });
  });
  it('USE-05 marking twice changes nothing, and the list is capped', () => {
    const days = [D(15)];
    expect(withDay(days, D(15))).toBe(days);
    expect(withDay(days, D(16))).toEqual([D(15), D(16)]);
    const many = Array.from({ length: KEEP + 20 }, (_, i) => `d${String(i).padStart(4, '0')}`);
    expect(withDay(many, 'e')).toHaveLength(KEEP);
  });
  it('USE-06 the line fits the run', () => {
    expect(usageLine({ run: 0, best: 0, total: 0, today: false })).toMatch(/tomorrow/);
    expect(usageLine({ run: 5, best: 5, total: 5, today: true })).toBe('Your longest run yet.');
    expect(usageLine({ run: 2, best: 9, total: 20, today: true })).toBe('Your best is 9 days.');
  });
});
