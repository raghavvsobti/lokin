import { useTestClock } from '../../../../test/clock';
import { atMin } from '@/lib/time';

import { sleepByDay } from '../healthMath';
import { useGlow } from '../store';

describe('Health Connect sleep and steps', () => {
  beforeEach(() => useTestClock('2026-12-13T12:00:00', 'Asia/Dubai'));

  it('GLOW-Health-01 a night counts on the morning it ended, and overlapping copies count once', () => {
    const s = atMin('2026-12-12', 23 * 60);
    const e = atMin('2026-12-13', 7 * 60);
    const out = sleepByDay([{ start: s, end: e }, { start: s + 30 * 60000, end: e - 30 * 60000 }, { start: atMin('2026-12-13', 14 * 60), end: atMin('2026-12-13', 14 * 60 + 30) }]);
    expect(out).toEqual({ '2026-12-13': 8 * 60 + 30 });
  });

  it('GLOW-Health-02 sync fills steps and sleep, but a night logged by hand keeps your number', () => {
    useGlow.getState().logSleep('2026-12-13', 420);
    useGlow.getState().syncHealth([{ day: '2026-12-13', steps: 8123, sleepMin: 300 }, { day: '2026-12-12', steps: 4000, sleepMin: 480 }]);
    const b = (d: string) => useGlow.getState().body.find((x) => x.day === d && x.deletedAt === null)!;
    expect(b('2026-12-13')).toMatchObject({ sleepMin: 420, steps: 8123, source: 'manual' });
    expect(b('2026-12-12')).toMatchObject({ sleepMin: 480, steps: 4000, source: 'health-connect' });
    expect(useGlow.getState().health?.at).toBe(Date.now());
  });
});
