import { bend, EDGE_X, layoutFull, rideAt, WORDS_X } from '../full';
import { roadOf } from '../look';
import { at } from '../road';
import { contrast, inkOn, skyAt } from '../road-art';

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
});
