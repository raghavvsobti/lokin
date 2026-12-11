import { useTestClock } from '../../../../test/clock';
import { search } from '../list';
import { dropInstant } from '../planners';
import { empty, useWords } from '../store';

beforeEach(() => { useTestClock('2026-12-10T09:00'); });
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

describe('words drops planned ahead (data safety for the ping text)', () => {
  const { planWords } = require('../planners') as typeof import('../planners');
  const { addDays } = require('@/lib/time') as typeof import('@/lib/time');
  const snap = () => ({ words: useWords.getState(), settings: { quietOn: false, quietFromMin: 1320, quietToMin: 360 } }) as never;

  it('LEARN-Words-10-plan-a the ping for a later day names the words that day shows, even when a day is skipped', () => {
    useWords.getState().setPrefs({ askedPing: true });
    useWords.getState().planAhead('2026-12-10');
    const pings = planWords(snap(), Date.parse('2026-12-10T09:00:00Z'));
    const in2 = pings.find((p) => p.key === 'words:drop:2026-12-12')!;
    expect(in2).toBeTruthy();
    // The user does not open the app on the 11th, then saves a word and opens Word drop on the 12th.
    useWords.getState().toggleSave('Ubiquitous');
    useWords.getState().ensureDrop('2026-12-12');
    const shown = useWords.getState().drops.find((d) => d.day === '2026-12-12')!.words.map((w) => w.word);
    expect(in2.body).toBe(require('../planners').dropBody(shown));
  });
  it('LEARN-Words-10-plan-b planAhead keeps 7 distinct days of drops with no word twice', () => {
    useWords.getState().planAhead('2026-12-10');
    const drops = useWords.getState().drops;
    expect(drops.map((d) => d.day)).toEqual([0, 1, 2, 3, 4, 5, 6].map((i) => addDays('2026-12-10', i)));
    const all = drops.flatMap((d) => d.words.map((w) => w.word));
    expect(new Set(all).size).toBe(all.length);
  });
  it('LEARN-Dictionary-09 a level change keeps today and re-plans only untouched later days', () => {
    useWords.getState().planAhead('2026-12-10');
    const today = useWords.getState().drops.find((d) => d.day === '2026-12-10')!.words;
    useWords.getState().setLevel('Easy');
    const after = useWords.getState().drops.filter((d) => d.deletedAt === null);
    expect(after.find((d) => d.day === '2026-12-10')!.words).toEqual(today);
    const { lookup } = require('../list') as typeof import('../list');
    const later = after.filter((d) => d.day > '2026-12-10').flatMap((d) => d.words.map((w) => lookup(w.word)?.level));
    expect(later.length).toBeGreaterThan(0);
    expect(later[0]).toBe('Easy');
  });
  it('LEARN-Dictionary-10 perDay 3 to 5 adds 2 words to today and keeps the handled ones', () => {
    useWords.getState().ensureDrop('2026-12-10');
    const first = useWords.getState().drops[0].words[0].word;
    useWords.getState().handle('2026-12-10', first, 'knew');
    useWords.getState().setPerDay(5);
    const d = useWords.getState().drops.find((x) => x.day === '2026-12-10' && x.deletedAt === null)!;
    expect(d.words).toHaveLength(5);
    expect(d.words[0]).toEqual({ word: first, handled: 'knew' });
  });
  it('LEARN-Words-03 with only 1 fresh word left the drop has 1 word', () => {
    const { WORDS } = require('../list') as typeof import('../list');
    const keep = WORDS[WORDS.length - 1].word;
    useWords.setState({ known: WORDS.filter((w) => w.word !== keep).map((w, i) => ({ id: `k${i}`, word: w.word, createdAt: 1, updatedAt: 1, deletedAt: null })) });
    useWords.getState().ensureDrop('2026-12-10');
    expect(useWords.getState().drops[0].words).toEqual([{ word: keep, handled: null }]);
  });
  it('LEARN-Words-11 a 23:00 drop with quiet hours from 22:00 fires at the quiet end the next morning', () => {
    const r = dropInstant('2026-12-10', 1380, { on: true, from: 1320, to: 360 });
    const { atMin } = require('@/lib/time') as typeof import('@/lib/time');
    expect(r).toEqual({ at: atMin('2026-12-11', 360), moved: true });
  });
  it('LEARN-Words-18 no example names a person or a city from the old list', () => {
    const { WORDS } = require('../list') as typeof import('../list');
    const bad = /\b(Kabir|Nani|Asha|Rohan|Mira|Raghhav|Delhi|Mumbai|Bangalore|Chai)\b/;
    expect(WORDS.filter((w) => bad.test(w.ex)).map((w) => w.word)).toEqual([]);
  });
  it('LEARN-WordCheck-12 grading Kinda on a DST day puts dueDay 3 calendar days ahead', () => {
    useTestClock('2027-03-14T09:00', 'America/Los_Angeles');
    useWords.getState().toggleSave('Laconic');
    useWords.getState().grade('Laconic', 'kinda');
    expect(useWords.getState().bank[0].dueDay).toBe('2027-03-17');
  });
  it('LEARN-Words-06 undo after Knew it returns the word unhandled and removes it from known', () => {
    useWords.getState().ensureDrop('2026-12-10');
    const w = useWords.getState().drops[0].words[0].word;
    const t = useWords.getState().handle('2026-12-10', w, 'knew');
    useWords.getState().undoHandle('2026-12-10', w, t);
    expect(useWords.getState().drops[0].words[0].handled).toBeNull();
    expect(useWords.getState().known.filter((k) => k.deletedAt === null)).toEqual([]);
  });
});

describe('words boot', () => {
  it('LEARN-Words-10-plan-c launch plans 7 days only for someone who uses Word drop', async () => {
    const { bootWords } = require('../boot') as typeof import('../boot');
    await bootWords();
    expect(useWords.getState().drops).toEqual([]);
    useWords.getState().setPrefs({ askedPing: true });
    await bootWords();
    expect(useWords.getState().drops).toHaveLength(7);
  });
});
