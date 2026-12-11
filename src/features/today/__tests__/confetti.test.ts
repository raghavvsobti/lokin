import { burst, pieceAt, shouldBurst, SPAN } from '../confetti';

describe('shouldBurst', () => {
  it('fires when the flame lights for the first time today', () => {
    expect(shouldBurst({ burstDay: undefined, today: '2026-12-10', wasLit: false, nowLit: true })).toBe(true);
    expect(shouldBurst({ burstDay: '2026-12-09', today: '2026-12-10', wasLit: false, nowLit: true })).toBe(true);
  });
  it('does not fire twice in one day, or when nothing lit', () => {
    expect(shouldBurst({ burstDay: '2026-12-10', today: '2026-12-10', wasLit: false, nowLit: true })).toBe(false);
    expect(shouldBurst({ burstDay: undefined, today: '2026-12-10', wasLit: true, nowLit: true })).toBe(false);
    expect(shouldBurst({ burstDay: undefined, today: '2026-12-10', wasLit: false, nowLit: false })).toBe(false);
  });
});

describe('burst', () => {
  it('is deterministic for a seed', () => {
    expect(burst(7, 24)).toEqual(burst(7, 24));
    expect(burst(7, 24)).not.toEqual(burst(8, 24));
  });
  it('makes the pieces asked for, going up and out', () => {
    const ps = burst(1, 30);
    expect(ps).toHaveLength(30);
    expect(ps.every((p) => p.vy < 0 && p.color >= 0 && p.size > 0)).toBe(true);
  });
});

describe('pieceAt', () => {
  const p = burst(3, 1)[0];
  it('starts at the origin, visible', () => {
    expect(pieceAt(p, 0, 0, 0)).toMatchObject({ x: 0, y: 0, opacity: 1 });
  });
  it('falls with gravity and fades out by the end', () => {
    // Gravity bends the path down: y(2t) is more than twice y(t).
    expect(pieceAt(p, 1, 0, 0).y - 2 * pieceAt(p, 0.5, 0, 0).y).toBeGreaterThan(0);
    expect(pieceAt(p, SPAN, 0, 0).opacity).toBe(0);
  });
});
