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
