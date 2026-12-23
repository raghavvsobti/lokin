import { BEAT, FADE_MS, STORY_MS, ease, seg, swell } from '../lock/beats';
import { BODY, BOLD, FINE, FLAME, GAPS, HEAD, JEWEL, LOTUS, OUTLINE, SHADE, SHEEN, TINY, TOUCH, URNA, flames, flip, land, mandala, pearls, place, rays, reverse, ripples, stars, tree } from '../lock/shapes';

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
  it('LOCK-Shape-01 the outline is one closed shape, and the head is the same on both sides', () => {
    expect(OUTLINE.startsWith('M200 36 ')).toBe(true);
    expect(OUTLINE.endsWith('200 36 Z')).toBe(true);
    expect(OUTLINE.match(/M/g)).toHaveLength(1);
    expect(flip(flip(HEAD))).toBe(HEAD);
    // Walking the left of the head back up passes the same points as the right going down, mirrored.
    const down = [...HEAD.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)(?= [CL]|$)/g)].map((m) => `${400 - Number(m[1])} ${m[2]}`);
    for (const p of down.slice(0, -1)) expect(reverse(flip(HEAD))).toContain(p);
  });

  it('LOCK-Shape-05 the pose is the earth-touching one: the right hand reaches the seat, the left rests in the lap', () => {
    // His right is the viewer's left. The lowest point of the outline on that side is the fingertips, on the top of the throne.
    const pts = [...OUTLINE.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const near = pts.filter(([x, y]) => Math.abs(x! - TOUCH.x) < 20 && Math.abs(y! - TOUCH.y) < 8);
    expect(near.length).toBeGreaterThan(0);
    expect(TOUCH.x).toBeLessThan(200);
    expect(TOUCH.y).toBeGreaterThan(380);
    expect(TOUCH.y).toBeLessThan(LOTUS.up.tip + 4);
    // The marks: the dot between the brows sits on the middle line, the jewel on top of the dome.
    expect(URNA.x).toBe(200);
    expect(JEWEL.y).toBeLessThan(40);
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
    const all = [BODY, BOLD, FINE, TINY, FLAME, LOTUS.top, LOTUS.back.d, LOTUS.up2.d, LOTUS.up.d, LOTUS.down.d, LOTUS.pearls, LOTUS.stamens, LOTUS.veins, flames(140, 40, 16), pearls(60, 44, 1.6), mandala(120, 24, 0.26, true).line, mandala(120, 24, 0.26, true).beads, rays(280, 24), ripples(380), ...stars(369, 800), t.trunk, t.leaves, l.far, l.mid, l.rise, l.crest];
    for (const d of all) { expect(d.length).toBeGreaterThan(10); expect(d).not.toMatch(/NaN|Infinity|undefined/); }
    expect(t.reach).toBeGreaterThan(100);
    expect(t.leaves.match(/Z/g)!.length).toBeLessThanOrEqual(70);
    expect(mandala(100, 12, 0.4, true).line.match(/Z/g)).toHaveLength(14);
    expect(mandala(100, 12, 0.4, true).beads.match(/Z/g)).toHaveLength(12);
    expect(mandala(100, 12, 0.4, false).beads).toBe('');
    expect(flames(140, 40, 16).match(/Z/g)).toHaveLength(40);
    expect(pearls(60, 44, 1.6).match(/Z/g)).toHaveLength(44);
    for (const h of [...SHEEN, ...SHADE]) { expect(h.r).toBeGreaterThan(0); expect(h.a).toBeGreaterThan(0); expect(h.a).toBeLessThanOrEqual(1); }
  });
});

describe('the awakening beats', () => {
  it('LOCK-Beat-01 every beat starts before it ends, inside the story', () => {
    for (const [a, b] of Object.values(BEAT)) { expect(a).toBeGreaterThanOrEqual(0); expect(b).toBeLessThanOrEqual(1); expect(a).toBeLessThan(b); }
    expect(STORY_MS + FADE_MS).toBeGreaterThanOrEqual(1600);
    expect(STORY_MS + FADE_MS).toBeLessThanOrEqual(2000);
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
