import { opener, pick, silence, weight, type Candidate } from '../logic';

const c = (id: string, days: number | null): Candidate => ({ id, name: `${id} Sharma`, rel: 'Friend', days });

describe('squad roulette', () => {
  it('SPECIAL-Roulette-01 the longer the silence the more tickets, so quiet friends come up far more often', () => {
    const pool = [c('fresh', 0), c('stale', 90)];
    let stale = 0;
    for (let i = 0; i < 400; i++) if (pick(pool, i)!.id === 'stale') stale++;
    expect(weight(pool[1]!)).toBe(91);
    expect(stale).toBeGreaterThan(330);
  });

  it('SPECIAL-Roulette-02 a respin never lands on the same person, and an empty squad gives nobody', () => {
    const pool = [c('a', 5), c('b', 5), c('z', null)];
    for (let i = 0; i < 60; i++) expect(pick(pool, i, 'a')!.id).not.toBe('a');
    expect(pick([], 1)).toBeNull();
    expect(pick([c('solo', 3)], 1, 'solo')!.id).toBe('solo');
  });

  it('SPECIAL-Roulette-03 the silence line and the opener fit how long it has been', () => {
    expect(silence(c('a', null))).toBe('No chat logged yet');
    expect(silence(c('a', 12))).toBe('12 days of silence');
    expect(silence(c('a', 95))).toBe('3 months of silence');
    expect(opener(c('Asha', 40), 1)).toMatch(/Asha/);
    expect(opener(c('Asha', 2), 1)).toMatch(/Asha/);
  });
});
