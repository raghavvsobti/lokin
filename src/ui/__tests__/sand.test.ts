// Sand titles: a word becomes grains, a shake spills them, and they settle
// back into the letters.
import { isShake, makeSand, sampleGrains, settled, stepSand, type SandWorld } from '../sand';

/** A 10 x 4 picture with a solid 4 x 2 block at (2, 1). */
function block(): Uint8Array {
  const w = 10, h = 4;
  const px = new Uint8Array(w * h * 4);
  for (let y = 1; y < 3; y++) for (let x = 2; x < 6; x++) px[(y * w + x) * 4 + 3] = 255;
  return px;
}

const world = (over: Partial<SandWorld> = {}): SandWorld => ({ width: 100, height: 50, gx: 0, gy: 0, loose: 0, dt: 1 / 60, ...over });

describe('sampleGrains', () => {
  it('UI-Sand-01 keeps only the inked pixels, in layout units', () => {
    const g = sampleGrains(block(), 10, 4, 1, 1);
    expect(g.length).toBe(8 * 2);
    expect([g[0], g[1]]).toEqual([2, 1]);
  });

  it('UI-Sand-02 a wider step gives fewer grains and scales by pixel density', () => {
    const g = sampleGrains(block(), 10, 4, 2, 2);
    expect(g.length).toBe(2 * 2);
    expect([g[0], g[1]]).toEqual([1, 1]);
  });

  it('UI-Sand-03 a blank picture gives no grains', () => {
    expect(sampleGrains(new Uint8Array(40 * 4), 10, 4, 1, 1).length).toBe(0);
  });
});

describe('stepSand', () => {
  it('UI-Sand-04 grains at home stay put', () => {
    const s = makeSand(new Float32Array([10, 10, 20, 12]));
    stepSand(s, world());
    expect(Array.from(s.p)).toEqual([10, 10, 20, 12]);
  });

  it('UI-Sand-05 a displaced grain springs back home', () => {
    const s = makeSand(new Float32Array([10, 10]));
    s.p[0] = 40;
    for (let i = 0; i < 240; i++) stepSand(s, world());
    expect(Math.abs(s.p[0] - 10)).toBeLessThan(0.5);
    expect(settled(s)).toBe(true);
  });

  it('UI-Sand-06 loose sand falls with the tilt and rests on the floor', () => {
    const s = makeSand(new Float32Array([10, 10]));
    for (let i = 0; i < 180; i++) stepSand(s, world({ loose: 1, gy: 900 }));
    expect(s.p[1]).toBeGreaterThan(45);
    expect(s.p[1]).toBeLessThanOrEqual(50);
    expect(settled(s)).toBe(false);
  });

  it('UI-Sand-07 grains never leave the box', () => {
    const s = makeSand(new Float32Array([1, 1, 99, 49]));
    s.v.splice(0, 4, -5000, -5000, 5000, 5000);
    stepSand(s, world({ loose: 1 }));
    for (let i = 0; i < s.p.length; i += 2) {
      expect(s.p[i]).toBeGreaterThanOrEqual(0);
      expect(s.p[i]).toBeLessThanOrEqual(100);
      expect(s.p[i + 1]).toBeGreaterThanOrEqual(0);
      expect(s.p[i + 1]).toBeLessThanOrEqual(50);
    }
  });
});

describe('isShake', () => {
  it('UI-Sand-08 a sharp change in acceleration is a shake, a slow tilt is not', () => {
    expect(isShake({ x: 0, y: 9.8, z: 0 }, { x: 14, y: 2, z: 3 })).toBe(true);
    expect(isShake({ x: 0, y: 9.8, z: 0 }, { x: 1, y: 9.6, z: 0.5 })).toBe(false);
  });
});
