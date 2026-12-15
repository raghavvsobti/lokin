import { at, head, pathOf, segments, travel, whereLine } from '../road';

const s = (id: string, name: string, time: number, end: number) => ({ id, name, time: time as never, end: end as never });
// The owner's morning: wake 6:00, gym 6:30 to 8:00, meditate 8:00 to 9:00, office 10:00 to 6:00 pm.
const DAY = [s('w', 'Wake up', 360, 390), s('g', 'Gym', 390, 480), s('m', 'Meditate', 480, 540), s('o', 'Office', 600, 1080)];

describe('the road', () => {
  it('GRIND-Road-01 the road has one bend per gap and passes through every point', () => {
    const pts = [{ x: 50, y: 0 }, { x: 20, y: 100 }, { x: 80, y: 200 }];
    const segs = segments(pts);
    expect(segs).toHaveLength(2);
    expect(pathOf(segs)).toBe('M50 0C50 50 20 50 20 100C20 150 80 150 80 200');
    expect(at(segs[0]!, 0)).toMatchObject({ x: 50, y: 0 });
    expect(at(segs[0]!, 1)).toMatchObject({ x: 20, y: 100 });
    expect(head(segs[0]!, 1).b).toEqual({ x: 20, y: 100 });
    expect(at(segs[0]!, 0.5).x).toBeCloseTo(35);
  });

  it('GRIND-Road-02 the traveler heads straight down at a stop and leans in a bend', () => {
    const seg = segments([{ x: 20, y: 0 }, { x: 80, y: 100 }])[0]!;
    expect(at(seg, 0.001).deg).toBeCloseTo(0, 0);
    expect(at(seg, 0.5).deg).toBeLessThan(-20);
  });

  it('GRIND-Road-03 the traveler leaves a stop when it starts and nears the next as it starts', () => {
    expect(travel(DAY, 300)).toEqual({ k: 0, t: 0.25 });
    expect(travel(DAY, 435)).toEqual({ k: 2, t: 0.5 });
    expect(travel(DAY, 390)).toEqual({ k: 2, t: 0.2 });
    expect(travel(DAY, 479)).toEqual({ k: 2, t: 0.8 });
    expect(travel(DAY, 570).k).toBe(3);
    expect(travel(DAY, 840)).toEqual({ k: 4, t: 0.5 });
    expect(travel(DAY, 1200)).toEqual({ k: 4, t: 0.8 });
    expect(travel([], 600)).toEqual({ k: 0, t: 0 });
  });

  it('GRIND-Road-04 tapping the traveler says where the day stands', () => {
    expect(whereLine(DAY, 300)).toBe('The day starts with Wake up at 6:00 am.');
    expect(whereLine(DAY, 435)).toBe('Gym. 45 min left.');
    expect(whereLine(DAY, 570)).toBe('On the way to Office. 30 min to go.');
    expect(whereLine(DAY, 1200)).toBe('End of the road for today.');
    expect(whereLine([], 1)).toBe('No stops yet. Add your first one.');
  });
});
