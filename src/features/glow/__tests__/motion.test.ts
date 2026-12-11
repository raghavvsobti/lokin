import { arcPath, countUp, ease, levelTop, surfacePath, tiltOf } from '../motion';

describe('tiltOf', () => {
  it('turns sideways gravity into -1..1 and clamps wild shakes', () => {
    expect(tiltOf(0)).toBe(0);
    expect(tiltOf(4.905)).toBeCloseTo(0.5, 2);
    expect(tiltOf(40)).toBe(1);
    expect(tiltOf(-40)).toBe(-1);
  });
  it('ignores junk readings', () => {
    expect(tiltOf(Number.NaN)).toBe(0);
  });
});

describe('levelTop', () => {
  it('is the floor when empty and the top when full, with padding', () => {
    expect(levelTop(100, 0, 10)).toBe(90);
    expect(levelTop(100, 1, 10)).toBe(10);
    expect(levelTop(100, 0.5, 10)).toBe(50);
  });
  it('clamps out of range fills', () => {
    expect(levelTop(100, 3, 10)).toBe(10);
    expect(levelTop(100, -1, 10)).toBe(90);
  });
});

describe('surfacePath', () => {
  const nums = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  it('draws a closed shape that fills to the floor', () => {
    const d = surfacePath(100, 200, 80, 0, 0, 0);
    expect(d.startsWith('M0 ')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    expect(d).toContain('L100 200');
  });
  it('is flat with no tilt and no ripple', () => {
    const ys = nums(surfacePath(100, 200, 80, 0, 0, 0)).filter((_, i) => i % 2 === 1).slice(0, -2);
    expect(new Set(ys).size).toBe(1);
  });
  it('leans with the tilt and stays inside the tank', () => {
    const d = surfacePath(100, 200, 80, 1, 0, 0);
    const pts = nums(d);
    const first = pts[1];
    const last = pts[pts.length - 5];
    expect(first).not.toBe(last);
    for (let i = 1; i < pts.length; i += 2) {
      expect(pts[i]).toBeGreaterThanOrEqual(0);
      expect(pts[i]).toBeLessThanOrEqual(200);
    }
  });
});

describe('arcPath', () => {
  it('starts at 12 o clock', () => {
    expect(arcPath(50, 50, 40)).toMatch(/^M 50 10 A 40 40/);
  });
});

describe('countUp', () => {
  it('eases from the old number to the new and lands exactly', () => {
    expect(countUp(0, 100, 0)).toBe(0);
    expect(countUp(0, 100, 1)).toBe(100);
    expect(countUp(0, 100, 2)).toBe(100);
    const mid = countUp(0, 100, 0.5);
    expect(mid).toBeGreaterThan(50);
    expect(mid).toBeLessThan(100);
  });
  it('counts down too', () => {
    expect(countUp(100, 0, 1)).toBe(0);
  });
  it('ease is monotonic', () => {
    expect(ease(0.2)).toBeLessThan(ease(0.4));
  });
});
