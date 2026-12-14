import { pulledLine } from '../healthMath';

const row = (day: string, steps: number | null, sleepMin: number | null, source = 'health-connect') => ({ day, steps, sleepMin, source, deletedAt: null });

describe('what Health Connect last pulled', () => {
  it('GLOW-Pull-01 says today steps and last night sleep', () => {
    expect(pulledLine([row('2026-12-14', 6420, 430)], '2026-12-14')).toBe('6,420 steps today, 7h 10m of sleep last night');
  });
  it('GLOW-Pull-02 falls back to older days, ignores hand-logged nights, and is empty with nothing', () => {
    expect(pulledLine([row('2026-12-13', 9000, null), row('2026-12-14', null, 400, 'manual')], '2026-12-14')).toBe('9,000 steps yesterday');
    expect(pulledLine([], '2026-12-14')).toBe('');
  });
});
