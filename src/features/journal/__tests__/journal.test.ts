import { useTestClock } from '../../../../test/clock';
import { monthCells, PATTERN_FALLBACK, pattern } from '../mood';
import { empty, promptIdFor, streak, useJournal, yearAgo } from '../store';

useTestClock('2026-12-10T21:00');
beforeEach(() => useJournal.setState(empty()));

describe('journal', () => {
  it('LEARN-Journal-01 a fresh store has no pages', () => expect(empty().entries).toEqual([]));
  it('LEARN-Journal-02 saving a day twice keeps one page', () => {
    useJournal.getState().saveDay('2026-12-10', { text: 'one' });
    useJournal.getState().saveDay('2026-12-10', { text: 'two' });
    expect(useJournal.getState().entries).toHaveLength(1);
    expect(useJournal.getState().entries[0].text).toBe('two');
  });
  it('LEARN-Journal-03 the prompt is the same for a day and moves by one the next day', () => {
    expect(promptIdFor('2026-12-10')).toBe(promptIdFor('2026-12-10'));
    expect((promptIdFor('2026-12-10') + 1) % 7).toBe(promptIdFor('2026-12-11'));
  });
  it('LEARN-Journal-04 the streak counts back from today over written pages only', () => {
    const s = useJournal.getState();
    s.saveDay('2026-12-10', { text: 'a' });
    s.saveDay('2026-12-09', { text: 'b' });
    s.saveDay('2026-12-07', { text: 'c' });
    expect(streak(useJournal.getState().entries, '2026-12-10')).toBe(2);
  });
  it('LEARN-Journal-05 a page with only a mood does not count to the streak', () => {
    useJournal.getState().saveDay('2026-12-10', { mood: 'Good' });
    expect(streak(useJournal.getState().entries, '2026-12-10')).toBe(0);
  });
  it('LEARN-Journal-06 one year ago from 29 Feb goes to 28 Feb', () => expect(yearAgo('2028-02-29')).toBe('2027-02-28'));
});

describe('mood', () => {
  it('LEARN-Mood-01 a month grid starts on the chosen weekday and has the right length', () => {
    const cells = monthCells(2026, 12, 0);
    expect(cells.filter(Boolean)).toHaveLength(31);
    expect(cells[0]).toBeNull();
    expect(cells[1]).toBe('2026-12-01');
  });
  it('LEARN-Mood-02 with no pages the pattern line is the fallback', () => expect(pattern([], [])).toBe(PATTERN_FALLBACK));
});
