import { useTestClock } from '../../../../test/clock';
import { ladderText, nextInterval } from '@/features/cards/srs';
import { atMin, dayKey } from '@/lib/time';
import { search, type Word } from '../list';
import { planWords } from '../planners';
import { dueWords, empty, useWords } from '../store';

beforeEach(() => { useTestClock('2026-12-10T09:00'); });
beforeEach(() => useWords.setState(empty()));

/** A saved word with the given interval, graded once. Returns the bank row. */
function gradeFrom(interval: number, grade: 'forgot' | 'kinda' | 'easy') {
  useWords.getState().toggleSave('Laconic');
  useWords.setState((s) => ({ bank: s.bank.map((b) => ({ ...b, interval })) }));
  useWords.getState().grade('Laconic', grade);
  return useWords.getState().bank[0];
}

describe('WordCheck grades', () => {
  it('LEARN-WordCheck-01 Easy from interval 0 gives 7 days', () => {
    const row = gradeFrom(0, 'easy');
    expect(row.interval).toBe(7);
    expect(row.dueDay).toBe('2026-12-17');
  });
  it('LEARN-WordCheck-02 Easy from interval 7 gives 14 days', () => {
    expect(gradeFrom(7, 'easy')).toMatchObject({ interval: 14, dueDay: '2026-12-24' });
  });
  it('LEARN-WordCheck-03 Easy from 14 days or more gives 30 days', () => {
    expect(gradeFrom(14, 'easy')).toMatchObject({ interval: 30, dueDay: '2027-01-09' });
    useWords.setState(empty());
    expect(gradeFrom(30, 'easy').interval).toBe(30);
  });
  it('LEARN-WordCheck-04 Forgot gives 1 day from any interval', () => {
    for (const from of [0, 3, 7, 14, 30]) {
      useWords.setState(empty());
      expect(gradeFrom(from, 'forgot')).toMatchObject({ interval: 1, dueDay: '2026-12-11' });
    }
  });
  it('LEARN-WordCheck-14 the ladder text is built from nextInterval, not typed in', () => {
    const a = nextInterval(0, 'easy');
    const b = nextInterval(a, 'easy');
    const c = nextInterval(b, 'easy');
    expect(ladderText()).toBe(`${a}, ${b}, then ${c} days`);
    expect(ladderText()).toBe('7, 14, then 30 days');
  });
});

describe('Dictionary search', () => {
  it('LEARN-Dictionary-02 "lac" puts Laconic first', () => {
    expect(search('lac')[0].word).toBe('Laconic');
  });
  it('LEARN-Dictionary-03 "CAFE" finds an entry spelled with an accent', () => {
    const cafe: Word = { word: 'café', say: 'ka-FAY', kind: 'noun', mean: 'A small coffee shop.', ex: 'We met at a café.', level: 'Easy' };
    expect(search('CAFE', [cafe]).map((w) => w.word)).toEqual(['café']);
    expect(search('café', [{ ...cafe, word: 'cafe' }]).map((w) => w.word)).toEqual(['cafe']);
  });
});

describe('Words pings', () => {
  const snap = () => ({ words: { ...useWords.getState(), prefs: { ...useWords.getState().prefs, dropMin: 480, askedPing: true } }, settings: { quietOn: false, quietFromMin: 1320, quietToMin: 360 } });
  it('LEARN-Words-20 after a zone change the pings are planned again at 8:00 in the new zone', () => {
    useTestClock('2026-12-10T05:00', 'Asia/Kolkata');
    const kolkata = planWords(snap() as never, Date.now());
    expect(kolkata).toHaveLength(7);
    expect(kolkata[0].when).toEqual({ type: 'once', at: atMin('2026-12-10', 480, 'Asia/Kolkata') });

    useTestClock('2026-12-10T05:00', 'America/Los_Angeles');
    const la = planWords(snap() as never, Date.now());
    expect(la).toHaveLength(7);
    expect(la[0].when).toEqual({ type: 'once', at: atMin('2026-12-10', 480, 'America/Los_Angeles') });
    expect((la[0].when as { at: number }).at).not.toBe((kolkata[0].when as { at: number }).at);
    // The same words on the same days: only the clock time moved.
    expect(la.map((r) => r.body)).toEqual(kolkata.map((r) => r.body));
    expect(dayKey(Date.now())).toBe('2026-12-10');
  });
  it('LEARN-Words-20b due words still read from the bank after the zone changes', () => {
    useWords.getState().toggleSave('Laconic');
    useTestClock('2026-12-10T05:00', 'Pacific/Auckland');
    expect(dueWords(useWords.getState().bank, dayKey()).map((b) => b.word)).toEqual(['Laconic']);
  });
});
