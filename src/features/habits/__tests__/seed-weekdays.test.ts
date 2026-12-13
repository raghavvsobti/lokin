import { useTestClock } from '../../../../test/clock';
import { addDays } from '@/lib/time';

import { seed } from '../store';
import { dayInfo, mainStreak } from '../streak';

describe('sample habits on every weekday', () => {
  it('TODAY-Streak-60 the sample day streak reads 24 and today is lit, whatever weekday it is (a Sunday read 22)', () => {
    for (let i = 0; i < 7; i++) {
      const d = addDays('2026-12-08', i);
      useTestClock(`${d}T22:00:00`, 'Asia/Kolkata');
      const s = seed(Date.now());
      const modes = { mode: 'Normal' } as never;
      expect([d, mainStreak(s as never, modes, d).n]).toEqual([d, 24]);
      expect([d, dayInfo(s as never, d, modes).state]).toEqual([d, 'lit']);
    }
  });
});
