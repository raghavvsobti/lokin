import { FEEDS, parseLimit, readCounts, serviceConfig, split, standing } from '../logic';

const IG = 'com.instagram.android';
const YT = 'com.google.android.youtube';
const settings = (over: object = {}) => ({ on: true, limit: 30, counter: true, feeds: { instagram: true, youtube: true }, ...over });

describe('SCROLL scroll lock', () => {
  it('SCROLL-01 the service gets the limit and only the feeds that are switched on, each with its player ids', () => {
    expect(serviceConfig(settings())).toEqual({
      on: true, limit: 30, counter: true,
      apps: [{ pkg: IG, name: 'Reels', ids: ['clips_viewer_view_pager'] }, { pkg: YT, name: 'Shorts', ids: ['reel_recycler'] }],
    });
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
});
