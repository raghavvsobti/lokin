import { arcCaption } from '../copy';

describe('goal arc caption', () => {
  it('GOALS-Copy-01 says where you are, dryly', () => {
    expect(arcCaption({ pct: 0, behind: false, over: false, done: false })).toBe('Not started. Fine.');
    expect(arcCaption({ pct: 40, behind: false, over: false, done: false })).toBe('Moving.');
    expect(arcCaption({ pct: 40, behind: true, over: false, done: false })).toBe('Behind pace. Still yours.');
    expect(arcCaption({ pct: 60, behind: false, over: true, done: false })).toBe('Overdue. Pick it back up.');
    expect(arcCaption({ pct: 100, behind: false, over: false, done: true })).toBe('Done. Go brag.');
  });
});
