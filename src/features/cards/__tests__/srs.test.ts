import { inLabel, nextInterval } from '@/features/cards/srs';

describe('spaced review', () => {
  it('forgot brings a card back tomorrow', () => {
    expect(nextInterval(14, 'forgot')).toBe(1);
  });
  it('easy climbs the ladder', () => {
    expect(nextInterval(7, 'easy')).toBeGreaterThan(7);
  });
  it('labels a one-day gap', () => {
    expect(inLabel(1).toLowerCase()).toContain('tomorrow');
  });
});
