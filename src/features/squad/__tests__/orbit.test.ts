import type { Entry } from '../roster';
import { FACE, NAME_H, pickOrbit, placeOrbit, rings, zoneOf, type Zone } from '../orbit';
import { arcOf } from '../spokering';
import { agoShort } from '../logic';
import { AURA_S, SPECKS, speckAt, strength } from '../light';

const e = (id: string, due: number | null, frac: number | undefined, phone?: string) => ({ p: { id, name: id, phone }, since: 1, due, frac, chip: null, key: id }) as unknown as Entry;
const DAY = [
  ...Array.from({ length: 9 }, (_, i) => e(`late${i}`, -9 + i, 1)),
  ...Array.from({ length: 6 }, (_, i) => e(`soon${i}`, 3 + i, 0.7)),
  ...Array.from({ length: 6 }, (_, i) => e(`fresh${i}`, 20, i / 20)),
  e('stranger', null, undefined),
];

describe('Squad orbit', () => {
  it('SQUAD-Orbit-01 the ring says how long it has been, and someone with no gap is never late', () => {
    expect(zoneOf(e('a', 0, 1))).toBe('late');
    expect(zoneOf(e('a', 4, 0.6))).toBe('soon');
    expect(zoneOf(e('a', 12, 0.1))).toBe('fresh');
    expect(zoneOf(e('a', null, 1))).toBe('soon');
    expect(zoneOf(e('a', null, undefined))).toBeNull();
  });

  it('SQUAD-Orbit-02 the most late come first, each ring has a limit, and the rest are counted', () => {
    const { list, more } = pickOrbit(DAY);
    expect(list.map((o) => o.e.p.id)).toEqual(['late0', 'late1', 'late2', 'late3', 'late4', 'late5', 'soon0', 'soon1', 'soon2', 'soon3', 'fresh0', 'fresh1', 'fresh2', 'fresh3']);
    expect(more).toBe(3);
    // Same day, same lateness: someone you have a number for goes first.
    expect(pickOrbit([e('a', -1, 1), e('b', -1, 1, '+971')]).list[0]!.e.p.id).toBe('b');
  });

  it('SQUAD-Orbit-03 everyone fits on the stage and no face covers another, from a small phone to a desk', () => {
    const { list } = pickOrbit(DAY);
    for (const [w, h] of [[328, 284], [358, 284], [398, 284], [735, 348]] as const) {
      const spots = [...placeOrbit(list, w, h).values()];
      expect(spots).toHaveLength(14);
      for (const s of spots) {
        const r = FACE[s.zone] / 2;
        expect(s.x - r).toBeGreaterThanOrEqual(0);
        expect(s.x + r).toBeLessThanOrEqual(w);
        expect(s.y - r).toBeGreaterThanOrEqual(0);
        expect(s.y + r + NAME_H).toBeLessThanOrEqual(h);
        for (const t of spots) if (t !== s) expect(Math.hypot(s.x - t.x, s.y - t.y)).toBeGreaterThan((FACE[s.zone] + FACE[t.zone]) / 2);
      }
    }
  });

  it('SQUAD-Orbit-04 logging one chat moves that face in and leaves the others where they were', () => {
    const before = pickOrbit(DAY.slice(0, 5));
    const spots = placeOrbit(before.list, 358, 284);
    const after = pickOrbit([e('late0', 14, 0), ...DAY.slice(1, 5)]);
    const next = placeOrbit(after.list, 358, 284, spots);
    for (const id of ['late1', 'late2', 'late3', 'late4']) expect(next.get(id)).toEqual(spots.get(id));
    expect(next.get('late0')!.zone).toBe('fresh');
  });

  it('SQUAD-Orbit-05 the late ring is the widest', () => {
    const r = rings(358, 284);
    const zones: Zone[] = ['fresh', 'soon', 'late'];
    expect(zones.map((z) => r[z].rx)).toEqual(zones.map((z) => r[z].rx).sort((a, b) => a - b));
  });

  it('SQUAD-Orbit-06 the ring round a face is drawn as far as the gap has run, and the words match', () => {
    expect(arcOf(40, 4, 0.25)).toBe('M20 2A18 18 0 0 1 38.00 20.00');
    expect(arcOf(40, 4, 0.75)).toContain(' 0 1 1 2.00 20.00');
    expect([0, 1, 13, 14, 59, 60].map(agoShort)).toEqual(['Today', 'Yesterday', '13 days ago', '2 weeks ago', '8 weeks ago', '2 months ago']);
  });
});

describe('The light behind the orbit', () => {
  it('SQUAD-Orbit-07 the ripples rise, then settle on a faint glow and stay there', () => {
    expect(strength(0)).toBeCloseTo(0.3);
    expect(strength(2)).toBeCloseTo(1);
    expect(strength(AURA_S)).toBeCloseTo(0.3);
  });

  it('SQUAD-Orbit-08 the specks fly out from the face and are gone at the end', () => {
    for (const s of SPECKS) {
      const early = speckAt(s, 0.3), later = speckAt(s, 0.6);
      expect(Math.hypot(later.x, later.y)).toBeGreaterThan(Math.hypot(early.x, early.y) - 1);
      expect(speckAt(s, 0).r).toBe(0);
      expect(speckAt(s, 1).r).toBe(0);
    }
  });
});
