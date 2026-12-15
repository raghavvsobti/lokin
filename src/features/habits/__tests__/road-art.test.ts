import { minAt, scene, skyAt } from '../road-art';

// Wake at 6:00 at the top, the day ends 10:00 pm at the foot.
const A = [{ min: 360, y: 0 }, { min: 600, y: 300 }, { min: 1320, y: 600 }];

describe('the sky behind the road', () => {
  it('GRIND-Sky-01 a height on the road stands for a time of day', () => {
    expect(minAt(A, 0)).toBe(360);
    expect(minAt(A, 150)).toBe(480);
    expect(minAt(A, 450)).toBe(960);
    expect(minAt(A, 9999)).toBe(1320);
    expect(minAt([], 10)).toBe(720);
  });

  it('GRIND-Sky-02 the sky is dark at night, blue at noon and warm at sunset', () => {
    expect(skyAt(60)).toBe('#141833');
    expect(skyAt(780)).toBe('#8ecbff');
    expect(skyAt(1110)).toBe('#ff8a5c');
    expect(skyAt(1400)).toBe('#141833');
  });

  it('GRIND-Sky-03 a morning start gets a sun, a late end gets a moon and stars, the day gets clouds', () => {
    const s = scene(A, 92, 600);
    expect(s.sky[0]!.offset).toBe(0);
    expect(s.sky[s.sky.length - 1]).toEqual({ offset: 1, color: '#141833' });
    expect(s.sun).not.toBeNull();
    expect(s.moon).not.toBeNull();
    expect(s.stars.length).toBeGreaterThan(0);
    expect(s.clouds.length).toBeGreaterThan(0);
    for (const st of s.stars) expect(minAt(A, st.y - 11)).toBeGreaterThanOrEqual(1150);
    const office = scene([{ min: 600, y: 0 }, { min: 1080, y: 300 }], 92, 300);
    expect(office.moon).toBeNull();
    expect(office.stars).toEqual([]);
  });
});
