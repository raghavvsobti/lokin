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

  it('FOUND-Legacy-04 removes a scalar that still holds the sample value, keeps a changed one and its date', () => {
    const fixture = { goal: 2.5, mode: 'Normal', modeUntil: '2026-12-09' };
    const out = dropLegacySeed('x', { goal: 2.5, mode: 'Sick', modeUntil: '2027-03-01' }, fixture);
    expect('goal' in out).toBe(false);
    expect(out.mode).toBe('Sick');
    expect(out.modeUntil).toBe('2027-03-01');
  });

  it('FOUND-Legacy-09 a list of plain values (days) passes through for the store migration to judge', () => {
    // Every day fingerprints the same, so dropping per value would wipe the user's own days too.
    const fixture = { lit: ['2026-12-08', '2026-12-07'] };
    expect(dropLegacySeed('x', { lit: ['2026-12-08', '2026-12-07', '2027-01-04'] }, fixture).lit).toEqual(['2026-12-08', '2026-12-07', '2027-01-04']);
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

describe('legacy maps keyed by day', () => {
  it('FOUND-Legacy-07 a day-keyed log is kept when only its last day matches the sample (no data loss)', () => {
    const fixture = { log: { '2026-12-08': ['wake'], '2026-12-09': ['wake', 'gym'] } };
    const mine = { log: { '2027-01-03': ['run'], '2027-01-04': ['wake', 'gym'] } };
    expect(dropLegacySeed('x', mine, fixture).log).toEqual(mine.log);
    const same = { log: { '2027-01-03': ['wake'], '2027-01-04': ['wake', 'gym'] } };
    expect('log' in dropLegacySeed('x', same, fixture)).toBe(false);
  });
});

describe('legacy seed context rules', () => {
  it('FOUND-Legacy-10 a positional list keeps every slot when the user changed any of them', () => {
    const fixture = { days: [{ type: 'Push', ex: ['Bench'] }, { type: 'Pull', ex: ['Row'] }, { type: 'Rest', ex: [] }] };
    const mine = { days: [{ type: 'Push', ex: ['Bench'] }, { type: 'Pull', ex: ['Row', 'Curl'] }, { type: 'Rest', ex: [] }] };
    expect(dropLegacySeed('gym', mine, fixture).days).toEqual(mine.days);
  });

  it('FOUND-Legacy-11 an untouched positional list is dropped whole', () => {
    const fixture = { days: [{ type: 'Push', ex: ['Bench'] }, { type: 'Rest', ex: [] }] };
    expect('days' in dropLegacySeed('gym', { days: fixture.days }, fixture)).toBe(false);
  });

  it('FOUND-Legacy-12 a date stays when a value it dates was changed by the user', () => {
    const fixture = { day: '2026-12-09', ml: 1250, goal: 2500 };
    const out = dropLegacySeed('water', { day: '2026-12-02', ml: 1500, goal: 2500 }, fixture);
    expect(out).toEqual({ day: '2026-12-02', ml: 1500 });
  });

  it('FOUND-Legacy-13 a date goes when every value beside it is untouched sample data', () => {
    const fixture = { day: '2026-12-09', ml: 1250, goal: 2500 };
    expect(dropLegacySeed('water', { day: '2026-12-02', ml: 1250, goal: 2500 }, fixture)).toEqual({});
  });
});
