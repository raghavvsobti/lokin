// Global search ranking: prefix beats mid-word, title beats body, recent beats old, five per group, accents and case ignored.
import { fold, GROUP_MAX, highlight, pushRecent, rank, recency, scoreItem, showAllLabel, tokens, visible, type Item } from '../logic';

const NOW = Date.UTC(2026, 11, 10, 12);
const DAY = 864e5;
let n = 0;
const item = (title: string, o: Partial<Item> = {}): Item => ({ key: `k${++n}`, kind: 'note', title, sub: '', icon: 'pen', to: 'NoteEdit', at: 0, ...o });
const titles = (items: Item[], q: string) => rank(items, q, NOW).flatMap((g) => g.hits.map((h) => h.item.title));

describe('search logic', () => {
  it('SEARCH-Rank-01 case and accents do not matter', () => {
    expect(fold('Café ÉCLAIR')).toBe('cafe eclair');
    expect(titles([item('Café au lait'), item('Tea')], 'CAFE')).toEqual(['Café au lait']);
    expect(titles([item('Cafe')], 'café')).toEqual(['Cafe']);
  });

  it('SEARCH-Rank-02 the start of a word beats the middle of a word', () => {
    const list = [item('Backgammon'), item('Gammon pie'), item('Sam gamble')];
    expect(titles(list, 'gam')).toEqual(['Gammon pie', 'Sam gamble', 'Backgammon']);
  });

  it('SEARCH-Rank-03 a title match beats a body match', () => {
    const body = item('Shopping', { body: 'buy milk and bread' });
    const title = item('Milk run');
    expect(titles([body, title], 'milk')).toEqual(['Milk run', 'Shopping']);
    // A mid-word title hit still beats a word-start body hit.
    expect(titles([item('Lunch', { body: 'milk' }), item('Buttermilk')], 'milk')).toEqual(['Buttermilk', 'Lunch']);
  });

  it('SEARCH-Rank-04 newer beats older when the match is the same', () => {
    const old = item('Gym plan', { at: NOW - 400 * DAY });
    const fresh = item('Gym bag', { at: NOW - 1 * DAY });
    expect(titles([old, fresh], 'gym')).toEqual(['Gym bag', 'Gym plan']);
    expect(recency(NOW, NOW)).toBeGreaterThan(recency(NOW - 90 * DAY, NOW));
    expect(recency(0, NOW)).toBe(0);
  });

  it('SEARCH-Rank-05 recency never outweighs a better kind of match', () => {
    const newMid = item('Backgammon', { at: NOW });
    const oldWord = item('Gammon', { at: NOW - 3000 * DAY });
    expect(titles([newMid, oldWord], 'gam')).toEqual(['Gammon', 'Backgammon']);
  });

  it('SEARCH-Rank-06 every word of the query has to match, in any order', () => {
    const a = item('Call Asha', { body: 'about the trip' });
    expect(titles([a, item('Call Bo')], 'trip asha')).toEqual(['Call Asha']);
    expect(titles([a], 'trip zebra')).toEqual([]);
    expect(scoreItem(a, '   ', NOW)).toBe(0);
    expect(tokens('  Hello   WORLD ')).toEqual(['hello', 'world']);
  });

  it('SEARCH-Rank-07 an exact title is on top', () => {
    expect(titles([item('Water the plants'), item('Water')], 'water')).toEqual(['Water', 'Water the plants']);
  });

  it('SEARCH-Rank-08 groups hold their kind, strongest group first, and count every match', () => {
    const list = [item('Gym bag', { kind: 'gadget' }), item('Gym', { kind: 'habit' }), item('Big gym plan', { kind: 'habit' })];
    const groups = rank(list, 'gym', NOW);
    expect(groups.map((g) => [g.kind, g.total])).toEqual([['habit', 2], ['gadget', 1]]);
    expect(groups[0]!.label).toBe('Habits');
  });

  it('SEARCH-Rank-09 a group shows five and offers Show all N, which shows everything', () => {
    const list = Array.from({ length: 12 }, (_, i) => item(`Note ${i}`));
    const [g] = rank(list, 'note', NOW);
    expect(g!.total).toBe(12);
    expect(visible(g!, false)).toHaveLength(GROUP_MAX);
    expect(showAllLabel(g!, false)).toBe('Show all 12');
    expect(visible(g!, true)).toHaveLength(12);
    expect(showAllLabel(g!, true)).toBeNull();
    const [small] = rank(list.slice(0, 5), 'note', NOW);
    expect(showAllLabel(small!, false)).toBeNull();
  });

  it('SEARCH-Rank-10 highlight bolds the matched part, ignoring case and accents', () => {
    expect(highlight('Water the plants', 'wat')).toEqual([{ text: 'Wat', hit: true }, { text: 'er the plants', hit: false }]);
    expect(highlight('Crème brûlée', 'creme')).toEqual([{ text: 'Crème', hit: true }, { text: ' brûlée', hit: false }]);
    expect(highlight('Backgammon', 'gam')).toEqual([{ text: 'Back', hit: false }, { text: 'gam', hit: true }, { text: 'mon', hit: false }]);
    expect(highlight('Nothing', 'zzz')).toEqual([{ text: 'Nothing', hit: false }]);
    expect(highlight('Two words', 'two wor').map((p) => p.text)).toEqual(['Two', ' ', 'wor', 'ds']);
  });

  it('SEARCH-Rank-11 recents keep six, newest first, each once', () => {
    let list: { key: string }[] = [];
    for (const k of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) list = pushRecent(list, { key: k });
    expect(list.map((r) => r.key)).toEqual(['g', 'f', 'e', 'd', 'c', 'b']);
    expect(pushRecent(list, { key: 'd' }).map((r) => r.key)).toEqual(['d', 'g', 'f', 'e', 'c', 'b']);
  });
});
