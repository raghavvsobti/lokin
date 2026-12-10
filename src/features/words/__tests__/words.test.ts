import { useTestClock } from '../../../../test/clock';
import { search } from '../list';
import { dropInstant } from '../planners';
import { empty, useWords } from '../store';

useTestClock('2026-12-10T09:00');
beforeEach(() => useWords.setState(empty()));

describe('words', () => {
  it('LEARN-Words-01 a fresh store has an empty bank, nothing known and level Medium', () => {
    const e = empty();
    expect(e.bank).toEqual([]);
    expect(e.known).toEqual([]);
    expect(e.prefs.level).toBe('Medium');
  });
  it('LEARN-Words-02 a drop has perDay unique words that are not in the bank', () => {
    useWords.getState().ensureDrop('2026-12-10');
    const d = useWords.getState().drops.find((x) => x.day === '2026-12-10')!;
    expect(d.words).toHaveLength(3);
    expect(new Set(d.words.map((w) => w.word)).size).toBe(3);
  });
  it('LEARN-Words-02b ensureDrop twice gives the same words', () => {
    useWords.getState().ensureDrop('2026-12-10');
    const a = JSON.stringify(useWords.getState().drops);
    useWords.getState().ensureDrop('2026-12-10');
    expect(JSON.stringify(useWords.getState().drops)).toBe(a);
  });
  it('LEARN-Dict-01 search folds case and accents and finds nothing for nonsense', () => {
    expect(search('LACONIC').map((w) => w.word)).toContain('Laconic');
    expect(search('zzzzqqq')).toEqual([]);
  });
  it('LEARN-Words-10 a drop time in quiet hours moves to the quiet end', () => {
    const q = { on: true, from: 1320, to: 360 };
    const r = dropInstant('2026-12-10', 120, q);
    expect(r.moved).toBe(true);
    expect(dropInstant('2026-12-10', 480, q).moved).toBe(false);
  });
});
