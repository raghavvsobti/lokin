import { useTestClock } from '../../../../test/clock';
import { atMin, dayKey } from '@/lib/time';

import { blankDay, lastNight, open, openLine, planCheckin, sinceLine, slots, week, type DayLog } from '../logic';

const CFG = { on: true, start: 600, end: 1320, gapMin: 180 };

describe('check-in logic', () => {
  beforeEach(() => useTestClock('2026-12-13T08:00:00', 'Asia/Dubai'));

  it('GLOW-CheckIn-01 default slots ring at 10, 13, 16, 19 and 22', () => {
    expect(slots(CFG)).toEqual([600, 780, 960, 1140, 1320]);
  });

  it('GLOW-CheckIn-02 a question shows up only once its meal has happened: lunch from 3 pm, dinner from 9 pm', () => {
    const d = blankDay('2026-12-13');
    expect(open(d, CFG, 600)).toEqual(['drinks', 'breakfast']);
    expect(open(d, CFG, 960)).toEqual(['drinks', 'breakfast', 'lunch']);
    expect(open(d, CFG, 1320)).toEqual(['drinks', 'breakfast', 'lunch', 'groom', 'dinner']);
  });

  it('GLOW-CheckIn-03 each ping asks only what is still open, and a fully answered slot is dropped', () => {
    const at = Date.parse('2026-12-13T04:00:00Z'); // 8 am in Dubai
    const today = dayKey(at);
    const days: DayLog[] = [{ ...blankDay(today), drinks: 'None', meals: { breakfast: { what: 'Eggs', food: 'Healthy', skipped: false, at } } }];
    const plan = planCheckin(CFG, days, at).filter((p) => p.day === today);
    // 10 am and 1 pm have nothing open (drinks and breakfast answered), so they are dropped.
    expect(plan.map((p) => p.min)).toEqual([960, 1140, 1320]);
    expect(plan[0]!.body).toBe('Still open: lunch.');
    expect(plan[2]!.body).toBe('Still open: lunch, haircut or trim and dinner.');
    expect(plan[0]!.at).toBe(atMin(today, 960));
  });

  it('GLOW-CheckIn-04 turned off, nothing rings', () => {
    expect(planCheckin({ ...CFG, on: false }, [], Date.now())).toEqual([]);
  });

  it('GLOW-CheckIn-05 tomorrow is planned in full so the morning ping is there even if the app is not opened', () => {
    const at = Date.parse('2026-12-13T19:00:00Z'); // 11 pm in Dubai
    const plan = planCheckin(CFG, [], at);
    expect(plan.every((p) => p.day === '2026-12-14')).toBe(true);
    expect(plan[0]!.body).toBe('Still open: drinks last night and breakfast.');
  });

  it('GLOW-CheckIn-06 last party counts the night before the day it was logged, and a party typed in by hand counts too', () => {
    const days: DayLog[] = [{ ...blankDay('2026-12-10'), drinks: 'Party' }, { ...blankDay('2026-12-12'), drinks: 'A few' }];
    expect(lastNight(days, ['Party'])).toBe('2026-12-09');
    expect(lastNight(days, ['Party', 'A few'])).toBe('2026-12-11');
    expect(lastNight([], ['Party'], '2026-11-30')).toBe('2026-11-30');
    expect(sinceLine('2026-12-09', '2026-12-13', 'party')).toBe('Last party 4 days ago');
    expect(sinceLine(null, '2026-12-13', 'party')).toBe('No party logged yet');
  });

  it('GLOW-CheckIn-07 the week counts healthy, okay, junk and skipped meals over the last 7 days', () => {
    const m = (food: 'Healthy' | 'Okay' | 'Junk' | null, skipped = false) => ({ what: '', food, skipped, at: 0 });
    const days: DayLog[] = [
      { ...blankDay('2026-12-13'), meals: { breakfast: m('Healthy'), lunch: m('Junk') } },
      { ...blankDay('2026-12-08'), meals: { dinner: m(null, true) }, drinks: 'Party' },
      { ...blankDay('2026-12-01'), meals: { dinner: m('Junk') } },
    ];
    expect(week(days, '2026-12-13')).toEqual({ healthy: 1, okay: 0, junk: 1, skipped: 1, drinkNights: 1 });
    expect(openLine([])).toBe('All answered');
  });
});
