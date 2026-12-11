import { motes } from '../glow-shape';

describe('manifest glow', () => {
  it('FX-Glow-01 same seed, same motes', () => {
    expect(motes(12, 'a', 300, 200)).toEqual(motes(12, 'a', 300, 200));
  });
  it('FX-Glow-02 different seed, different motes', () => {
    expect(motes(12, 'a', 300, 200)).not.toEqual(motes(12, 'b', 300, 200));
  });
  it('FX-Glow-03 every mote stays inside the box and drifts slowly', () => {
    for (const m of motes(20, 'x', 300, 200)) {
      expect(m.x).toBeGreaterThanOrEqual(0);
      expect(m.x).toBeLessThanOrEqual(300);
      expect(m.y).toBeGreaterThanOrEqual(0);
      expect(m.y).toBeLessThanOrEqual(200);
      expect(m.period).toBeGreaterThanOrEqual(4000);
    }
  });
});
