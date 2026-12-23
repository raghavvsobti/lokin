import { BEAT, FADE_MS, STORY_MS, ease, seg, swell } from '../lock/beats';
import { BODY, EDGE, GAPS, LOTUS, OUTLINE, flip, land, mandala, place, rays, reverse, ripples, stars, tree } from '../lock/shapes';

/** The on-curve points of each closed shape in a path, and the area they wind (the sign is the direction). */
function winds(d: string): number[] {
  return d.split('Z').map((part) => part.trim()).filter(Boolean).map((part) => {
    const pts: number[][] = [];
    for (const m of part.matchAll(/([MCL])([^MCL]*)/g)) {
      const n = (m[2]!.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
      pts.push([n[n.length - 2]!, n[n.length - 1]!]);
    }
    return pts.reduce((sum, p, i) => { const q = pts[(i + 1) % pts.length]!; return sum + (p[0]! * q[1]! - q[0]! * p[1]!); }, 0);
  });
}

describe('the lock cover shapes', () => {
  it('LOCK-Shape-01 the outline is one closed shape, the same on both sides', () => {
    expect(OUTLINE.startsWith('M200 14 ')).toBe(true);
    expect(OUTLINE.endsWith('200 14 Z')).toBe(true);
    expect(OUTLINE.match(/M/g)).toHaveLength(1);
    expect(flip(flip(EDGE))).toBe(EDGE);
    // Walking the left side back up passes the same points as the right side going down, mirrored.
    const down = [...EDGE.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)(?= [CL]|$)/g)].map((m) => `${400 - Number(m[1])} ${m[2]}`);
    for (const p of down.slice(0, -1)) expect(reverse(flip(EDGE))).toContain(p);
  });

  it('LOCK-Shape-02 the gaps under the arms are wound against the outline, so a plain fill leaves them open', () => {
    const [body] = winds(OUTLINE);
    const gaps = winds(GAPS);
    expect(gaps).toHaveLength(2);
    for (const g of gaps) expect(Math.sign(g)).toBe(-Math.sign(body!));
    expect(BODY).toBe(`${OUTLINE} ${GAPS}`);
  });

  it('LOCK-Shape-03 a shape is turned, sized and moved into place', () => {
    expect(place('M0 0 L10 0', { x: 5, y: 5, deg: 90 })).toBe('M5 5 L5 15');
    expect(place('M0 0 C1 2, 3 4, 5 6 Z', { x: 10, y: 20, s: 2 })).toBe('M10 20 C12 24, 16 28, 20 32 Z');
  });

  it('LOCK-Shape-04 every drawn shape is made of real numbers', () => {
    const t = tree(369, 184, 250, 520, 300);
    const l = land(369, 800, 520, 280);
    const all = [BODY, LOTUS.back.d, LOTUS.mid.d, LOTUS.front.d, mandala(120, 24, 0.26, true).line, mandala(120, 24, 0.26, true).beads, rays(280, 24), ripples(380), ...stars(369, 800), t.trunk, t.leaves, l.far, l.mid, l.rise, l.crest];
    for (const d of all) { expect(d.length).toBeGreaterThan(10); expect(d).not.toMatch(/NaN|Infinity|undefined/); }
    expect(t.reach).toBeGreaterThan(100);
    expect(t.leaves.match(/Z/g)!.length).toBeLessThanOrEqual(70);
    expect(mandala(100, 12, 0.4, true).line.match(/Z/g)).toHaveLength(14);
    expect(mandala(100, 12, 0.4, true).beads.match(/Z/g)).toHaveLength(12);
    expect(mandala(100, 12, 0.4, false).beads).toBe('');
  });
});

describe('the awakening beats', () => {
  it('LOCK-Beat-01 every beat starts before it ends, inside the story', () => {
    for (const [a, b] of Object.values(BEAT)) { expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(1); expect(a).toBeLessThan(b); }
    expect(STORY_MS + FADE_MS).toBeGreaterThan(2500);
    expect(STORY_MS + FADE_MS).toBeLessThan(3500);
    expect(STORY_MS + FADE_MS).toBeLessThanOrEqual(5000);
  });

  it('LOCK-Beat-02 the curves start still, end still and never go back', () => {
    expect([ease(0, 0.2, 0.6), ease(0.2, 0.2, 0.6), ease(0.6, 0.2, 0.6), ease(1, 0.2, 0.6)]).toEqual([0, 0, 1, 1]);
    expect(seg(0.4, 0.2, 0.6)).toBeCloseTo(0.5);
    let last = 0;
    for (let w = 0; w <= 1.0001; w += 0.01) { const v = ease(w, 0, 1); expect(v).toBeGreaterThanOrEqual(last - 1e-9); last = v; }
    expect(ease(0.02, 0, 1)).toBeLessThan(0.001);
    expect([swell(0), swell(0.5), swell(1)].map((v) => Math.round(v * 1000) / 1000)).toEqual([0, 1, 0]);
  });
});
