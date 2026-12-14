import { useTestClock } from '../../../../test/clock';
import { compute, type PeriodStats } from '../compute';
import { weekEndingOn } from '../windows';

const base = (o: Partial<PeriodStats> = {}): PeriodStats => ({
  period: 'Week', startDay: '2026-11-30', endDay: '2026-12-06', days: 7, habitExpected: 30, habitDone: 27, activeDays: 6,
  habitMisses: [], gymSessions: 2, pagesRead: 40, journalPages: 3, ...o,
});

const meals = (o: Partial<NonNullable<PeriodStats['meals']>> = {}): NonNullable<PeriodStats['meals']> => ({ healthy: 8, okay: 4, junk: 3, skipped: 0, drinkNights: 0, lastParty: null, prevJunk: null, ...o });

describe('report reads the new data through stats', () => {
  it('LEARN-Report-90 gather picks up steps, sleep, water and the daily check-in without touching their stores from recap code', () => {
    require('../selectors');
    const { useGlow, empty: ge } = require('@/features/glow/store') as typeof import('@/features/glow/store');
    const { useWater, empty: we } = require('@/features/water/store') as typeof import('@/features/water/store');
    const { useCheckin, empty: ce } = require('@/features/checkin/store') as typeof import('@/features/checkin/store');
    const { gather } = require('../gather') as typeof import('../gather');
    const at = useTestClock('2026-12-10T10:00');
    useGlow.setState(ge());
    useGlow.getState().syncHealth(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'].map((day) => ({ day, steps: 8000, sleepMin: 420 })));
    useWater.setState(we());
    useWater.getState().add(2000, 'app', at - 8 * 86400000);
    useCheckin.setState({ ...ce(), days: [
      { day: '2026-12-01', drinks: 'Party', groom: null, meals: { lunch: { what: 'Pizza', food: 'Junk', skipped: false, at } } },
      { day: '2026-12-02', drinks: 'None', groom: null, meals: { lunch: { what: 'Dal', food: 'Healthy', skipped: false, at }, dinner: { what: '', food: null, skipped: true, at } } },
    ] });
    const s = gather(weekEndingOn('2026-12-06'), at);
    expect(s.steps).toMatchObject({ avg: 8000, days: 4 });
    expect(s.sleep).toMatchObject({ avgMin: 420, nights: 4 });
    expect(s.meals).toMatchObject({ healthy: 1, junk: 1, skipped: 1, drinkNights: 1, lastParty: '2026-11-30' });
    expect(s.activeDays).toBeGreaterThanOrEqual(2);
  });
  it('LEARN-Report-91 no check-in answers and no steps means no meals and no steps, never zeros', () => {
    require('../selectors');
    const { useGlow, empty: ge } = require('@/features/glow/store') as typeof import('@/features/glow/store');
    const { useCheckin, empty: ce } = require('@/features/checkin/store') as typeof import('@/features/checkin/store');
    const { gather } = require('../gather') as typeof import('../gather');
    const at = useTestClock('2026-12-10T10:00');
    useGlow.setState(ge());
    useCheckin.setState(ce());
    const s = gather(weekEndingOn('2026-12-06'), at);
    expect(s.steps ?? null).toBeNull();
    expect(s.meals ?? null).toBeNull();
  });
});

describe('report says what changed', () => {
  it('LEARN-Report-92 habits, sleep and water are compared with last week, in plain words', () => {
    const c = compute(base({ sleep: { avgMin: 420, nights: 5, worst: null, prevAvgMin: 380 }, waterAvgMl: 2000, waterGoalMl: 2500, prev: { habitRate: 78, gym: 3, pages: 10, journal: 1, waterAvgMl: 2400 } }));
    const by = Object.fromEntries((c.moves ?? []).map((m) => [m.key, m]));
    expect(by.habits).toMatchObject({ n: '90%', s: 'Up 12 points on last week', tone: 'good' });
    expect(by.sleep).toMatchObject({ n: '7h', s: 'Up 40m on last week', tone: 'good' });
    expect(by.water).toMatchObject({ s: 'Down 0.4 L on last week', tone: 'bad' });
  });
  it('LEARN-Report-93 a week still running compares rates and averages but not counts', () => {
    const c = compute(base({ partial: true, prev: { habitRate: 78, gym: 5, pages: 100, journal: 1, waterAvgMl: null } }));
    const keys = (c.moves ?? []).map((m) => m.key);
    expect(keys).toContain('habits');
    expect(keys).not.toContain('gym');
  });
  it('LEARN-Report-94 nothing from last week to compare keeps the row honest', () => {
    const c = compute(base({ prev: { habitRate: null, gym: null, pages: null, journal: null, waterAvgMl: null } }));
    const habits = (c.moves ?? []).find((m) => m.key === 'habits');
    expect(habits?.s).toBe('Nothing from last week to compare');
    expect(habits?.tone).toBe('flat');
  });
});

describe('report food, drinks and steps', () => {
  it('LEARN-Report-95 a lot of junk shows up under take care with a check-in action', () => {
    const c = compute(base({ meals: meals({ healthy: 5, okay: 3, junk: 7, prevJunk: 4 }) }));
    expect(c.care[0]).toMatchObject({ t: 'Junk 7 of 15 meals', s: 'Up from 4 last week' });
    expect(c.action).toEqual({ label: 'Log today\'s meals', to: 'CheckIn' });
  });
  it('LEARN-Report-96 mostly healthy meals is a win with its number', () => {
    const c = compute(base({ meals: meals({ healthy: 11, okay: 2, junk: 1 }) }));
    expect(c.wins?.find((w) => w.key === 'win:food')).toMatchObject({ t: '11 healthy meals', s: 'Out of the 14 you logged' });
  });
  it('LEARN-Report-97 drinks on 3 nights is flagged and names the last party', () => {
    const c = compute(base({ meals: meals({ drinkNights: 3, lastParty: '2026-12-05' }) }));
    expect(c.care.find((l) => l.key === 'drinks')).toMatchObject({ t: 'Drinks on 3 nights', s: 'Last party Saturday' });
  });
  it('LEARN-Report-98 steps are a win at 7,000 a day and a worry under 4,000, with 3 days of data at least', () => {
    expect(compute(base({ steps: { avg: 8400, days: 5, prevAvg: 6000 } })).wins?.find((w) => w.key === 'win:steps')?.t).toBe('8,400 steps a day');
    const low = compute(base({ steps: { avg: 3000, days: 5, prevAvg: null } }));
    expect(low.care[0]).toMatchObject({ key: 'steps', t: 'Low on steps' });
    expect(low.action?.to).toBe('Body');
    expect(compute(base({ steps: { avg: 3000, days: 2, prevAvg: null } })).care.some((l) => l.key === 'steps')).toBe(false);
  });
  it('LEARN-Report-99 each worry opens its own screen', () => {
    const to = (o: Partial<PeriodStats>) => compute(base(o)).action?.to;
    expect(to({ habitMisses: [{ name: 'Gym', missed: 4, expected: 5 }] })).toBe('Streak');
    expect(to({ calls: [{ name: 'Asha Rao', late: 30, every: 14 }] })).toBe('People');
    expect(to({ waterAvgMl: 800, waterGoalMl: 2500 })).toBe('Water');
    expect(to({ lowDays: 4 })).toBe('Journal');
    expect(to({ sleep: { avgMin: 400, nights: 4, worst: { day: '2026-12-04', min: 300 }, prevAvgMin: 400 } })).toBe('Body');
  });
  it('LEARN-Report-100 nothing wrong still offers one small action, and a quiet week offers the first habit tick', () => {
    expect(compute(base({ mainStreak: 3 })).action).toEqual({ label: 'Tick today\'s habits', to: 'Streak' });
    expect(compute(base({ activeDays: 1 })).action).toEqual({ label: 'Tick a habit', to: 'Streak' });
  });
});

describe('report range text', () => {
  it('LEARN-Report-103 a one day preview reads "14 Dec", never "14 Dec to 14 Dec"', () => {
    const { rangeText } = require('../windows') as typeof import('../windows');
    expect(rangeText({ period: 'Week', startDay: '2026-12-14', endDay: '2026-12-14' })).toBe('14 Dec');
    expect(rangeText({ period: 'Month', startDay: '2026-12-01', endDay: '2026-12-01' })).toBe('1 December');
  });
});
