import { scribble } from '../ink-shape';

describe('ink underline', () => {
  it('FX-Ink-01 starts at the left edge and ends at the right edge', () => {
    const d = scribble(120, 0);
    expect(d.startsWith('M 2 6')).toBe(true);
    expect(d.trim().endsWith('118.0 6')).toBe(true);
  });
  it('FX-Ink-02 the second pass sits lower than the first', () => {
    expect(scribble(120, 1).startsWith('M 2 10')).toBe(true);
  });
});
