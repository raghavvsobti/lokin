import { tiltOf } from '../tilt';

describe('note card tilt', () => {
  it('NOTES-Tilt-01 stable per id and never more than 1.5 degrees', () => {
    expect(tiltOf('abc')).toBe(tiltOf('abc'));
    for (const id of ['a', 'bb', 'ccc', 'n_9f3', '']) expect(Math.abs(parseFloat(tiltOf(id)))).toBeLessThanOrEqual(1.5);
  });
  it('NOTES-Tilt-02 returns a degree string', () => {
    expect(tiltOf('abc')).toMatch(/^-?\d(\.\d)?deg$/);
  });
});
