import { fireEvent, screen } from '@testing-library/react-native';

import '@/features';

import { FlameLit } from '@/features/today/FlameLit';
import { LIT_LINES, LIT_MILESTONES, litLine } from '@/features/today/litLines';
import { useSparkStore } from '@/features/spark/store';

import { renderScreen } from '../render';

describe('the flame-lit moment', () => {
  it('LIT-01 shows the run, the Spark the flame paid, a line to keep and a way out', async () => {
    const onClose = jest.fn();
    await renderScreen(<FlameLit open day="2026-12-16" run={7} onClose={onClose} />);
    expect(screen.getByTestId('flame-lit')).toBeTruthy();
    expect(screen.getByText('+20 Spark')).toBeTruthy();
    expect(screen.getByText(LIT_MILESTONES[7]!)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Keep going'));
    expect(onClose).toHaveBeenCalled();
  });

  it('LIT-02 shows nothing while closed', async () => {
    await renderScreen(<FlameLit open={false} day="2026-12-16" run={7} onClose={() => {}} />);
    expect(screen.queryByTestId('flame-lit')).toBeNull();
  });

  it('LIT-03 quiet mode hides the points and keeps the line', async () => {
    useSparkStore.setState({ quiet: true });
    await renderScreen(<FlameLit open day="2026-12-16" run={4} onClose={() => {}} />);
    expect(screen.queryByText('+20 Spark')).toBeNull();
    expect(screen.getByText(litLine('2026-12-16', 4))).toBeTruthy();
  });

  it('LIT-04 the line is the same all day, changes with the day, and is never long or dashed', () => {
    expect(litLine('2026-12-16', 4)).toBe(litLine('2026-12-16', 4));
    const seen = new Set(Array.from({ length: 40 }, (_, i) => litLine(`2026-11-${String((i % 28) + 1).padStart(2, '0')}`, 4)));
    expect(seen.size).toBeGreaterThan(5);
    for (const l of [...LIT_LINES, ...Object.values(LIT_MILESTONES)]) {
      expect(l.length).toBeLessThanOrEqual(90);
      expect(l).not.toMatch(/[—–]/);
    }
  });
});

describe('a tick shows the habit run', () => {
  const { StreakPop, streakWords } = require('@/features/today/StreakPop') as typeof import('@/features/today/StreakPop');
  const { isMilestone } = require('@/features/today/litLines') as typeof import('@/features/today/litLines');

  it('LIT-05 the card names the habit and its run', async () => {
    await renderScreen(<StreakPop pop={{ key: 1, name: 'Gym', days: 5 }} />);
    expect(screen.getByText('Gym')).toBeTruthy();
    expect(screen.getByText('5 days in a row.')).toBeTruthy();
    expect(screen.getByLabelText('Gym. 5 days in a row.')).toBeTruthy();
  });
  it('LIT-06 nothing shows before a tick, and day one has its own words', async () => {
    await renderScreen(<StreakPop pop={null} />);
    expect(screen.queryByTestId('streak-pop')).toBeNull();
    expect(streakWords(1)).toBe('Day one. It starts here.');
  });
  it('LIT-07 milestone runs take the full screen, with the habit name on top', async () => {
    expect([3, 7, 14, 21, 30, 50, 100, 365].every(isMilestone)).toBe(true);
    expect([1, 2, 4, 8, 99].some(isMilestone)).toBe(false);
    await renderScreen(<FlameLit open day="2026-12-16" run={7} name="Gym" onClose={() => {}} />);
    expect(screen.getByText('GYM')).toBeTruthy();
    expect(screen.queryByText('+20 Spark')).toBeNull();
  });
});
