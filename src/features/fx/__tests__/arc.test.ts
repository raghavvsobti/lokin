import { gaugePath, gaugePoint, milestones } from '../arc-shape';

describe('goal arc', () => {
  it('FX-Arc-01 the gauge is a three quarter circle that starts bottom left', () => {
    const p = gaugePoint(0, 50, 60, 60);
    expect(p.x).toBeCloseTo(60 - 50 * Math.SQRT1_2, 1);
    expect(p.y).toBeCloseTo(60 + 50 * Math.SQRT1_2, 1);
    const end = gaugePoint(100, 50, 60, 60);
    expect(end.x).toBeCloseTo(60 + 50 * Math.SQRT1_2, 1);
    expect(end.y).toBeCloseTo(p.y, 1);
  });
  it('FX-Arc-02 50 percent sits at the top', () => {
    const p = gaugePoint(50, 50, 60, 60);
    expect(p.x).toBeCloseTo(60, 1);
    expect(p.y).toBeCloseTo(10, 1);
  });
  it('FX-Arc-03 milestone ticks light up once passed', () => {
    expect(milestones(0).map((m) => m.hit)).toEqual([false, false, false]);
    expect(milestones(50).map((m) => m.hit)).toEqual([true, true, false]);
    expect(milestones(100).map((m) => m.hit)).toEqual([true, true, true]);
  });
  it('FX-Arc-04 the path is a single SVG arc', () => {
    expect(gaugePath(50, 60, 60).startsWith('M ')).toBe(true);
    expect(gaugePath(50, 60, 60)).toContain(' A 50 50 0 1 1 ');
  });
});
