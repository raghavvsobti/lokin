import { arcPoint, skyPosition } from '../sky';

describe('skyPosition', () => {
  it('puts the sun at the start, top and end of the day arc', () => {
    expect(skyPosition(360)).toMatchObject({ body: 'sun', t: 0 });
    expect(skyPosition(720)).toMatchObject({ body: 'sun', t: 0.5 });
    expect(skyPosition(1079).t).toBeCloseTo(1, 2);
  });
  it('hands over to the moon at sunset and back at sunrise', () => {
    expect(skyPosition(1080)).toMatchObject({ body: 'moon', t: 0 });
    expect(skyPosition(0).body).toBe('moon');
    expect(skyPosition(359).body).toBe('moon');
    expect(skyPosition(359).t).toBeLessThanOrEqual(1);
  });
  it('keeps t inside 0..1 for every minute', () => {
    for (let m = 0; m < 1440; m += 7) {
      const { t } = skyPosition(m);
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThanOrEqual(1);
    }
  });
});

describe('arcPoint', () => {
  it('runs left to right and peaks in the middle', () => {
    const a = arcPoint(0, 100, 40);
    const m = arcPoint(0.5, 100, 40);
    const z = arcPoint(1, 100, 40);
    expect(a.x).toBe(0);
    expect(z.x).toBe(100);
    expect(m.x).toBe(50);
    expect(a.y).toBeCloseTo(40);
    expect(m.y).toBeCloseTo(0);
  });
});
