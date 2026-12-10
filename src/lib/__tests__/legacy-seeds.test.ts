import { dropLegacySeed, fingerprint } from '../legacy-seeds';

describe('legacy sample data from the first APK', () => {
  it('FOUND-Legacy-01 ids, foreign ids, dates and timestamps do not change a fingerprint', () => {
    const a = { id: 'k2j3h4g5mio0x1y2', habitId: 'aaa111', name: 'Gym', day: '2026-12-01', at: 1796000000000, n: 3 };
    const b = { id: 'zz99yy88mip0a1b2', habitId: 'bbb222', name: 'Gym', day: '2027-01-15', at: 1801000000000, n: 3 };
    expect(fingerprint(a)).toBe(fingerprint(b));
  });

  it('FOUND-Legacy-02 text or small numbers the user typed change a fingerprint', () => {
    expect(fingerprint({ name: 'Gym', n: 3 })).not.toBe(fingerprint({ name: 'Gym!', n: 3 }));
    expect(fingerprint({ name: 'Gym', n: 3 })).not.toBe(fingerprint({ name: 'Gym', n: 4 }));
  });

  it('FOUND-Legacy-03 drops sample rows and keeps the user rows of a store with a fixture', () => {
    const saved = {
      habits: [
        { id: 'x1', name: 'Wake up', at: '6:00 am', icon: 'sun', days: [0, 1, 2, 3, 4, 5, 6] },
        { id: 'x2', name: 'Swim', at: '7:00 am', icon: 'wave', days: [1] },
      ],
    };
    const fixture = { habits: [{ id: 'f1', name: 'Wake up', at: '6:00 am', icon: 'sun', days: [0, 1, 2, 3, 4, 5, 6] }] };
    expect(dropLegacySeed('anything', saved, fixture).habits).toEqual([saved.habits[1]]);
  });

  it('FOUND-Legacy-04 removes a scalar that still holds the sample value and keeps a changed one', () => {
    const fixture = { goal: 2.5, mode: 'Normal', modeUntil: '2026-12-09' };
    const out = dropLegacySeed('x', { goal: 2.5, mode: 'Sick', modeUntil: '2027-03-01' }, fixture);
    expect('goal' in out).toBe(false);
    expect(out.mode).toBe('Sick');
    expect('modeUntil' in out).toBe(false);
  });

  it('FOUND-Legacy-05 a store with no fixture passes through untouched', () => {
    const saved = { rows: [{ id: 'a', name: 'mine' }] };
    expect(dropLegacySeed('kids', saved)).toBe(saved);
  });

  it('FOUND-Legacy-06 bundles a fixture for every store the first APK had', () => {
    const { legacySeedNames } = require('../legacy-seeds') as typeof import('../legacy-seeds');
    expect(legacySeedNames()).toEqual(expect.arrayContaining(['habits', 'water', 'vault', 'notes', 'squad']));
  });
});
