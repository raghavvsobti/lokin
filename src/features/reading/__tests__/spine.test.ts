import { spineOf, shelfLine, shelfScale } from '../spine';

describe('book spines', () => {
  it('READ-Spine-01 fatter books get wider spines, within limits', () => {
    expect(spineOf('Dune', 700).w).toBeGreaterThan(spineOf('Dune', 120).w);
    expect(spineOf('x', 5).w).toBeGreaterThanOrEqual(26);
    expect(spineOf('x', 9000).w).toBeLessThanOrEqual(56);
  });
  it('READ-Spine-02 the same title always gets the same colour and height', () => {
    expect(spineOf('Atomic Habits', 300)).toEqual(spineOf('Atomic Habits', 300));
    expect(spineOf('Atomic Habits', 300).h).toBeGreaterThanOrEqual(120);
  });
  it('READ-Spine-03 shelf line is dry, not a lecture', () => {
    expect(shelfLine(0, 12)).toBe('Zero books. The shelf is judging nobody.');
    expect(shelfLine(1, 12)).toBe('1 of 12. A start.');
    expect(shelfLine(6, 12)).toBe('6 of 12. Halfway, nice.');
    expect(shelfLine(12, 12)).toBe('12 of 12. Goal done. Go outside.');
    expect(shelfLine(15, 12)).toBe('15 of 12. Overachiever.');
  });
});

describe('shelf fit', () => {
  it('LEARN-Reading-17 spines that already fit keep their width', () => {
    expect(shelfScale([30, 30, 30], 400)).toBe(1);
    expect(shelfScale([30, 30], 0)).toBe(1);
  });
  it('LEARN-Reading-18 twelve books squeeze to fit a 320 wide phone, never below 40 percent', () => {
    const w = Array.from({ length: 12 }, () => 38);
    const k = shelfScale(w, 320);
    expect(k).toBeLessThan(1);
    expect(k).toBeGreaterThanOrEqual(0.4);
    expect(shelfScale(Array.from({ length: 60 }, () => 38), 320)).toBe(0.4);
  });
});
