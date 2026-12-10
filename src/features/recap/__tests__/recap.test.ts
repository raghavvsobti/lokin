import { useTestClock } from '../../../../test/clock';
import { compute, type PeriodStats } from '../compute';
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
    const c = compute(stats());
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
  beforeEach(() => useRecap.setState({ ...empty(), prefs: { ...empty().prefs, firstRunAt: 1 } }));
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
    expect(useRecap.getState().prefs.firstRunAt).toBe(at);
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
