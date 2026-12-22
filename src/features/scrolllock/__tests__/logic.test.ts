import { costLine, FEEDS, flameOf, LINES, modeOf, streakLine, parseLimit, readCounts, serviceConfig, split, standing } from '../logic';

const IG = 'com.instagram.android';
const YT = 'com.google.android.youtube';
const settings = (over: object = {}) => ({ on: true, limit: 30, counter: true, feeds: { instagram: true, youtube: true }, mode: 'strict' as const, shared: true, lookup: true, bumps: true, dim: true, ai: true, gifs: [] as string[], ...over });

describe('SCROLL scroll lock', () => {
  it('SCROLL-01 the service gets the limit and only the feeds that are switched on, each with its player ids', () => {
    const cfg = serviceConfig(settings());
    expect(cfg).toEqual(expect.objectContaining({ on: true, limit: 30, counter: true, mode: 'strict', shared: true, lookup: true }));
    expect(cfg.apps.map((a) => [a.pkg, a.name, a.ids, a.ask])).toEqual([[IG, 'Reels', ['clips_viewer_view_pager'], false], [YT, 'Shorts', ['reel_recycler'], true]]);
    expect(cfg.apps[0]!.shared).toContain('clips_sent_by');
    expect(serviceConfig(settings({ feeds: { instagram: false, youtube: true } })).apps.map((a) => a.pkg)).toEqual([YT]);
  });

  it('SCROLL-02 with every feed off, or the lock off, the service is told to do nothing', () => {
    expect(serviceConfig(settings({ feeds: { instagram: false, youtube: false } })).on).toBe(false);
    expect(serviceConfig(settings({ on: false })).on).toBe(false);
  });

  it('SCROLL-03 a feed added later counts as on, and a silly limit is pulled into range', () => {
    expect(serviceConfig(settings({ feeds: {} })).apps).toHaveLength(FEEDS.length);
    expect(serviceConfig(settings({ limit: 0 })).limit).toBe(1);
    expect(serviceConfig(settings({ limit: 99999 })).limit).toBe(500);
    expect(serviceConfig(settings({ limit: 12.6 })).limit).toBe(13);
  });

  it('SCROLL-04 a typed limit is a whole number from 1 to 500 or nothing', () => {
    expect(parseLimit(' 25 ')).toBe(25);
    expect(parseLimit('500')).toBe(500);
    for (const bad of ['', '0', '501', '2.5', '-3', 'ten', '1e2']) expect(parseLimit(bad)).toBeNull();
  });

  it('SCROLL-05 counts come back as today and the six days before, oldest first, by feed', () => {
    const json = JSON.stringify({ day: '2026-12-22', days: { '2026-12-22': { [IG]: 12, [YT]: 5 }, '2026-12-20': { [YT]: 40 }, '2026-11-01': { [IG]: 99 } } });
    const c = readCounts(json, '2020-01-01');
    expect(c.today).toEqual({ day: '2026-12-22', total: 17, byFeed: { instagram: 12, youtube: 5 } });
    expect(c.week.map((d) => d.day)).toEqual(['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22']);
    expect(c.week.map((d) => d.total)).toEqual([0, 0, 0, 0, 40, 0, 17]);
  });

  it('SCROLL-06 the week crosses a month and a year', () => {
    expect(readCounts(JSON.stringify({ day: '2027-01-02', days: {} }), 'x').week[0]!.day).toBe('2026-12-27');
  });

  it('SCROLL-07 broken counts are a week of zeros, never a crash', () => {
    for (const bad of [null, undefined, '', 'not json', '[]', '{"day":5,"days":7}', '{"days":{"2026-12-22":{"a":"x","b":-4,"c":null}}}']) {
      const c = readCounts(bad, '2026-12-22');
      expect(c.today).toEqual({ day: '2026-12-22', total: 0, byFeed: {} });
      expect([c.bonus, c.trapped, c.mins, c.visits, c.streak]).toEqual([0, false, 0, 0, 0]);
      expect(c.week).toHaveLength(7);
    }
  });

  it('SCROLL-08 the standing says what is left, and a count past the limit shows as the limit', () => {
    expect(standing(12, 30)).toEqual({ used: 12, left: 18, spent: false, line: '18 left today' });
    expect(standing(29, 30).line).toBe('1 left today');
    expect(standing(30, 30)).toEqual({ used: 30, left: 0, spent: true, line: 'Spent for today. Opens again tomorrow.' });
    expect(standing(34, 30).used).toBe(30);
    expect(standing(0, 30).line).toBe('30 left today');
  });

  it('SCROLL-09 the split names each feed, biggest first', () => {
    expect(split({ instagram: 3, youtube: 9 })).toBe('9 Shorts, 3 Reels');
    expect(split({ instagram: 0 })).toBe('');
    expect(split({})).toBe('');
  });

  it('SCROLL-10 the mode goes to the service, and anything unknown is strict', () => {
    expect(serviceConfig(settings({ mode: 'easy' })).mode).toBe('easy');
    expect(serviceConfig(settings({ mode: 'medium' })).mode).toBe('medium');
    expect(serviceConfig(settings({ mode: 'whatever' })).mode).toBe('strict');
    expect(modeOf('Easy')).toBe('easy');
    expect(modeOf('?')).toBe('strict');
    expect(serviceConfig(settings({ shared: false, lookup: false }))).toEqual(expect.objectContaining({ shared: false, lookup: false }));
  });

  it('SCROLL-11 the service gets the flame in all four moods as plain paths', () => {
    const { looks } = serviceConfig(settings());
    expect(Object.keys(looks).sort()).toEqual(['asleep', 'blazing', 'shivering', 'warm']);
    for (const l of Object.values(looks)) {
      expect(l.k).toBeGreaterThan(0);
      expect(l.shapes.length).toBeGreaterThan(2);
      for (const sh of l.shapes) expect(sh.d).toMatch(/^M/);
    }
    expect(looks.asleep.k).toBeLessThan(looks.blazing.k);
  });

  it('SCROLL-12 the flame burns down as the count climbs', () => {
    expect(flameOf(0, 30).mood).toBe('blazing');
    expect(flameOf(11, 30).mood).toBe('blazing');
    expect(flameOf(12, 30).mood).toBe('warm');
    expect(flameOf(22, 30).mood).toBe('warm');
    expect(flameOf(23, 30).mood).toBe('shivering');
    expect(flameOf(29, 30).mood).toBe('shivering');
    expect(flameOf(30, 30)).toEqual(expect.objectContaining({ mood: 'asleep', name: 'Burnt out' }));
    expect(flameOf(1, 1).mood).toBe('asleep');
  });

  it('SCROLL-13 today\'s extras and a sprung scroll trap are read back', () => {
    const c = readCounts(JSON.stringify({ day: '2026-12-22', bonus: 3, trapped: true, days: {} }), 'x');
    expect([c.bonus, c.trapped]).toEqual([3, true]);
  });

  it('SCROLL-14 breathers, the fade, the lines and only real file paths for GIFs go to the service', () => {
    const cfg = serviceConfig(settings({ dim: false, gifs: ['/data/a.gif', 'https://x/y.gif', 7] }));
    expect([cfg.bumps, cfg.dim]).toEqual([true, false]);
    expect(cfg.gifs).toEqual(['/data/a.gif']);
    expect(Object.keys(cfg.lines).sort()).toEqual(['bump', 'enter', 'trap', 'wall']);
    for (const list of Object.values(LINES)) {
      expect(list.length).toBeGreaterThan(1);
      for (const l of list) expect(l.replace(/\{(n|min|visit|streak)\}/g, '')).not.toMatch(/[{}]/);
    }
  });

  it('SCROLL-15 minutes, visits and the streak are read back', () => {
    const c = readCounts(JSON.stringify({ day: '2026-12-22', secs: 545, visits: 4, streak: 5, days: {} }), 'x');
    expect([c.mins, c.visits, c.streak]).toEqual([9, 4, 5]);
    const d = readCounts(JSON.stringify({ day: '2026-12-22', enters: 14, swipes: 9, days: {} }), 'x');
    expect([d.enters, d.swipes]).toEqual([14, 9]);
  });

  it('SCROLL-16 the streak and the cost read as plain lines', () => {
    expect(streakLine(5).title).toBe('5 day streak');
    expect(streakLine(1).title).toBe('1 day streak');
    expect(streakLine(0).title).toBe('Streak burnt');
    expect(costLine(12, 9, 4)).toBe('12 videos, 9 min, 4 visits');
    expect(costLine(1, 0, 1)).toBe('1 video, 1 visit');
  });
});
