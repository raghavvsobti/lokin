import { along, bend, EDGE_X, layoutFull, planFull, rideAt, trackOf, WORDS_X, type Row } from '../full';
import { roadOf } from '../look';
import { at } from '../road';
import { contrast, inkOn, RAIN_LAP, skyAt, skyLayers } from '../road-art';

/** Highest and lowest the road runs between `x0` and `x1` on one bend. */
function band(seg: Parameters<typeof at>[0], x0: number, x1: number) {
  const ys: number[] = [];
  for (let t = 0; t <= 1.0001; t += 0.01) { const p = at(seg, Math.min(1, t)); if (p.x >= x0 && p.x <= x1) ys.push(p.y); }
  return { top: Math.min(...ys), foot: Math.max(...ys) };
}

describe('the full road', () => {
  it('GRIND-Full-01 the road never runs through the words of a stop, however tall they are', () => {
    for (const width of [320, 360, 390, 430, 760]) {
      const hs = [48, 128, 48, 72, 96, 48, 128];
      const g = layoutFull(hs, width, 3);
      hs.forEach((h, i) => {
        const p = g.pts[i + 1]!;
        const left = i % 2 === 0;
        const [x0, x1] = left ? [p.x + WORDS_X, width] : [0, p.x - WORDS_X];
        if (i > 0) expect(band(g.segs[i]!, x0, x1).foot + 14).toBeLessThanOrEqual(p.y - h / 2);
        expect(band(g.segs[i + 1]!, x0, x1).top - 14).toBeGreaterThanOrEqual(p.y + h / 2);
      });
    }
  });

  it('GRIND-Full-02 stops swing left and right, inside the lane', () => {
    const g = layoutFull([48, 48, 48], 390, 1);
    expect(g.pts.slice(1, 4).map((p) => p.x)).toEqual([EDGE_X, 390 - EDGE_X, EDGE_X]);
    const wide = layoutFull([48, 48], 760, 1);
    expect(wide.pts[2]!.x - wide.pts[1]!.x).toBe(480 - 2 * EDGE_X);
  });

  it('GRIND-Full-03 the traveler and its clock stay clear of the words above and below', () => {
    for (const h of [48, 72, 128]) for (const t of [0, 0.5, 1]) {
      const g = layoutFull([h, h], 390, 1);
      const { here } = rideAt(g, 1, t);
      expect(here.y - 28).toBeGreaterThanOrEqual(g.pts[1]!.y + h / 2);
      expect(here.y + 41).toBeLessThanOrEqual(g.pts[2]!.y - h / 2);
    }
    expect(bend(48, 48, 390)).toBeGreaterThanOrEqual(84);
  });

  it('GRIND-Full-04 words read on every hour of the sky', () => {
    for (let m = 0; m <= 1440; m += 5) expect(contrast(skyAt(m), inkOn(skyAt(m)))).toBeGreaterThan(4.5);
  });

  it('GRIND-Full-05 an older save, or a road this app does not know, is the full road', () => {
    expect([undefined, null, 'x', 'full', 'side', 'bands'].map(roadOf)).toEqual(['full', 'full', 'full', 'full', 'side', 'bands']);
  });

  const DAY: Row[] = [[435, 465, 47], [475, 485, 66], [485, 540, 47], [540, 570, 47], [590, 610, 128], [1110, 1155, 68], [1170, 1190, 54], [1290, 1310, 54]];

  it('GRIND-Full-06 no star and no cloud sits on the road or on the words', () => {
    for (const width of [320, 390, 430, 760]) for (const ride of [0, 3, 5, 8]) {
      const p = planFull(DAY, width, ride);
      const road = p.geo.segs.flatMap((s) => Array.from({ length: 41 }, (_, i) => at(s, i / 40)));
      expect(p.scene.stars.length).toBeGreaterThan(0);
      for (const d of p.scene.stars) for (const q of road) expect(Math.hypot(d.x - q.x, d.y - q.y)).toBeGreaterThan(18);
      expect(p.scene.clouds.length).toBeGreaterThan(0);
      for (const c of p.scene.clouds) for (const q of road) expect(q.x > c.x && q.x < c.x + c.w && q.y > c.y - c.w * 0.4 && q.y < c.y).toBe(false);
    }
  });

  it('GRIND-Full-07 the traveler drives in from the stop before and ends where the clock is', () => {
    const g = layoutFull([48, 128, 48], 390, 2);
    const { t, here } = rideAt(g, 2, 0.5);
    const track = trackOf(g.segs[2]!, 0.08, t);
    expect(along(track.x, 1)).toBeCloseTo(here.x);
    expect(along(track.y, 1)).toBeCloseTo(here.y);
    for (let v = 0.1; v <= 1; v += 0.1) expect(along(track.run, v)).toBeGreaterThan(along(track.run, v - 0.1));
    expect(along(track.run, 1)).toBeLessThan(track.len);
    expect([along([1, 3], -1), along([1, 3], 0.5), along([1, 3], 2)]).toEqual([1, 2, 3]);
  });

  it('GRIND-Full-08 rain repeats without a seam', () => {
    const lines = skyLayers('rain', 390, RAIN_LAP * 2).flatMap((l) => (l.t === 'line' ? [l] : []));
    const lap = lines.filter((l) => l.y1 >= 0 && l.y1 < RAIN_LAP);
    expect(lap.length).toBeGreaterThan(50);
    for (const l of lap) expect(lines.some((m) => Math.abs(m.x1 - l.x1) < 1e-6 && Math.abs(m.y1 - l.y1 - RAIN_LAP) < 1e-6)).toBe(true);
  });
});
