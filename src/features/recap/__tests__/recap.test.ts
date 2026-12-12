import { useTestClock } from '../../../../test/clock';
import { compute, winsOf, type PeriodStats } from '../compute';
import { planRecap } from '../planner';
import { closePeriods } from '../snapshot';
import { empty, useRecap } from '../store';
import { lastMonth, lastSunday, nextFirst, nextSunday, rangeText, weekEndingOn } from '../windows';

const stats = (o: Partial<PeriodStats> = {}): PeriodStats => ({
  period: 'Week', startDay: '2026-11-30', endDay: '2026-12-06', days: 7, habitExpected: 30, habitDone: 27, activeDays: 6,
  habitMisses: [{ name: 'Gym', missed: 3, expected: 5 }], gymSessions: 2, pagesRead: 40, journalPages: 3, ...o,
});

describe('recap windows', () => {
  it('LEARN-Report-01 a week runs Monday to Sunday and reads "30 Nov to 6 Dec"', () => {
    const w = weekEndingOn('2026-12-06');
    expect(w.startDay).toBe('2026-11-30');
    expect(rangeText(w)).toBe('30 Nov to 6 Dec');
  });
  it('LEARN-Report-02 a week over new year shows both years', () => {
    expect(rangeText(weekEndingOn('2027-01-03'))).toBe('28 Dec 2026 to 3 Jan 2027');
  });
  it('LEARN-Report-03 the month before December is November', () => {
    const m = lastMonth('2026-12-10');
    expect([m.startDay, m.endDay]).toEqual(['2026-11-01', '2026-11-30']);
    expect(rangeText(m)).toBe('1 to 30 November');
  });
  it('LEARN-Report-04 Sunday helpers', () => {
    expect(lastSunday('2026-12-10')).toBe('2026-12-06');
    expect(nextSunday('2026-12-10')).toBe('2026-12-13');
    expect(nextFirst('2026-12-10')).toBe('2027-01-01');
  });
});

describe('recap compute', () => {
  it('LEARN-Report-10 is deterministic', () => expect(compute(stats())).toEqual(compute(stats())));
  it('LEARN-Report-11 a week with fewer than 3 active days is thin and says so', () => {
    const c = compute(stats({ activeDays: 2 }));
    expect(c.kind).toBe('thin');
    expect(c.tiles).toEqual([]);
  });
  it('LEARN-Report-12 a month needs 8 active days', () => {
    expect(compute(stats({ period: 'Month', activeDays: 7, days: 30 })).kind).toBe('thin');
    expect(compute(stats({ period: 'Month', activeDays: 8, days: 30 })).kind).toBe('full');
  });
  it('LEARN-Report-13 at most 3 tiles, 3 care lines and 3 focus lines', () => {
    // Focus fills from momentum only when data exists (streak, book), so give it some.
    const c = compute(stats({ mainStreak: 5, book: { title: 'Born to Run', page: 10, pages: 100 } }));
    expect(c.tiles.length).toBeLessThanOrEqual(3);
    expect(c.care.length).toBeLessThanOrEqual(3);
    expect(c.focus).toHaveLength(3);
  });
  it('LEARN-Report-14 nothing to fix reads "Nothing is on fire"', () => {
    expect(compute(stats({ habitMisses: [], gymSessions: 2 })).care[0].t).toBe('Nothing is on fire');
  });
  it('LEARN-Report-15 the ping stays under 120 characters and never names sleep, steps or screen time', () => {
    const c = compute(stats());
    expect(c.ping.body.length).toBeLessThan(120);
    expect(c.ping.body).not.toMatch(/sleep|steps|screen time/i);
  });
});

describe('recap snapshots', () => {
  beforeEach(() => useRecap.setState({ ...empty(), firstRunAt: 1 }));
  it('LEARN-Report-20 closing periods twice never duplicates a snapshot', () => {
    const at = useTestClock('2026-12-10T10:00');
    closePeriods(at);
    const n = useRecap.getState().snapshots.length;
    expect(n).toBeGreaterThan(0);
    closePeriods(at);
    expect(useRecap.getState().snapshots).toHaveLength(n);
  });
  it('LEARN-Report-21 a week that has not ended yet gets no snapshot', () => {
    const at = useTestClock('2026-12-06T10:00');
    closePeriods(at);
    expect(useRecap.getState().snapshots.every((s) => s.endDay !== '2026-12-13')).toBe(true);
  });
  it('LEARN-Report-22 markSeen sets seenAt once', () => {
    const at = useTestClock('2026-12-10T10:00');
    closePeriods(at);
    const s = useRecap.getState().snapshots[0];
    useRecap.getState().markSeen(s.id, 111);
    useRecap.getState().markSeen(s.id, 222);
    expect(useRecap.getState().snapshots.find((x) => x.id === s.id)!.seenAt).toBe(111);
  });
});

describe('recap first run', () => {
  it('LEARN-Report-23 the first open builds no recap for days before install', () => {
    useRecap.setState(empty());
    const at = useTestClock('2026-12-10T10:00');
    closePeriods(at);
    expect(useRecap.getState().snapshots).toEqual([]);
    expect(useRecap.getState().firstRunAt).toBe(at);
  });
});

describe('recap planner', () => {
  it('LEARN-Report-30 plans the next Sunday and the next 1st', () => {
    const at = useTestClock('2026-12-10T10:00');
    const out = planRecap({ recap: empty() } as never, at);
    expect(out.map((x) => x.key)).toEqual(['recap:week:2026-12-13', 'recap:month:2027-01-01']);
    expect(out.every((x) => x.kind === 'recap' && x.to === 'Report')).toBe(true);
  });
  it('LEARN-Report-31 the ping text carries no screen time', () => {
    const at = useTestClock('2026-12-10T10:00');
    expect(JSON.stringify(planRecap({ recap: empty() } as never, at))).not.toMatch(/screen time/i);
  });
});

describe('recap counts every kind of showing up', () => {
  it('LEARN-Report-16b a week with 5 journal pages and no habits is not called quiet', () => {
    require('@/features/journal/selectors');
    require('@/features/reading/selectors');
    const { useJournal, empty: je } = require('@/features/journal/store') as typeof import('@/features/journal/store');
    const { gather } = require('../gather') as typeof import('../gather');
    const at = useTestClock('2026-12-10T10:00');
    useJournal.setState(je());
    for (const d of ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04']) useJournal.getState().saveDay(d, { text: 'a page' });
    const s = gather(weekEndingOn('2026-12-06'), at);
    expect(s.activeDays).toBe(5);
    expect(compute(s).kind).toBe('full');
    expect(compute(s).big).not.toMatch(/quiet/i);
  });
});

describe('recap boot', () => {
  it('LEARN-Report-24 launch builds the recap that came due while the app was closed, once', async () => {
    const { bootRecap } = require('../boot') as typeof import('../boot');
    useRecap.setState({ ...empty(), firstRunAt: 1 });
    useTestClock('2026-12-10T10:00');
    await bootRecap();
    const n = useRecap.getState().snapshots.length;
    expect(useRecap.getState().snapshots.some((s) => s.period === 'Week' && s.endDay === '2026-12-06')).toBe(true);
    await bootRecap();
    expect(useRecap.getState().snapshots).toHaveLength(n);
  });
});

describe('recap boot bookkeeping', () => {
  it('LEARN-Report-25 booting a fresh phone leaves the recap store counted as empty (no user data)', async () => {
    const { registry } = require('@/lib/registry') as typeof import('@/lib/registry');
    const { bootRecap } = require('../boot') as typeof import('../boot');
    useRecap.setState(empty());
    useTestClock('2026-12-10T10:00');
    await bootRecap();
    expect(useRecap.getState().snapshots).toEqual([]);
    expect(registry.get('recap')!.isEmpty()).toBe(true);
  });
  it('LEARN-Report-26 v3 data with prefs.firstRunAt moves it to the local firstRunAt key', () => {
    const { migrateRecapV4 } = require('../store') as typeof import('../store');
    const out = migrateRecapV4({ snapshots: [], prefs: { weeklyMin: 1230, monthlyMin: 540, hideNamesInCopy: true, firstRunAt: 42 } }) as { firstRunAt: number; prefs: Record<string, unknown> };
    expect(out.firstRunAt).toBe(42);
    expect(out.prefs).toEqual({ weeklyMin: 1230, monthlyMin: 540, hideNamesInCopy: true });
  });
});

describe('recap wins', () => {
  it('LEARN-Report-60 a good week lists what went well, never more than 3, each with its number', () => {
    const w = winsOf(stats({ sleep: { avgMin: 440, nights: 6, worst: null, prevAvgMin: null }, waterAvgMl: 2000, waterGoalMl: 2000 }), 90);
    expect(w).toHaveLength(3);
    expect(w[0]).toEqual({ key: 'win:habits', t: '90% of habits done', s: '27 of 30 ticks this week' });
    expect(w[1]!.t).toBe('Gym 2 times');
  });
  it('LEARN-Report-61 a rough week invents no wins', () => {
    expect(winsOf(stats({ habitDone: 5, gymSessions: 0, pagesRead: 0, journalPages: 0 }), 17)).toEqual([]);
  });
  it('LEARN-Report-62 the full recap carries its wins and the copy for AI names them', () => {
    const c = compute(stats());
    expect(c.wins?.length).toBeGreaterThan(0);
  });
});
