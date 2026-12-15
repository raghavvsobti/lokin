import '@/features';
import { planJournal } from '@/features/journal/planners';
import { useJournal, type JournalEntry } from '@/features/journal/store';
import { useNudges } from '@/features/nudges/store';
import { formatDay } from '@/lib/format';
import { seedId } from '@/lib/id';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { useTestClock } from '../../../../test/clock';
import { groupByMonth, hasMemoryOn, metaLine, onThisDay, onThisDayLabel, searchMemories, yearsAgo } from '../logic';
import { empty, liveMemories, seed, useMemories, type Memory } from '../store';

const people = [{ id: 'a', name: 'Asha Rao' }, { id: 'k', name: 'Kabir' }, { id: 'n', name: 'Nani' }];
const mem = (day: string, text = 'x', extra: Partial<Memory> = {}): Memory => create<Memory>({ text, day, people: [], media: [], ...extra }, 1);

beforeEach(() => { registry.resetAll(); useTestClock('2026-12-15T10:00:00', 'Asia/Dubai'); });

describe('memories store', () => {
  it('MEM-01 add saves a trimmed memory for today with no people, and blank text saves nothing', () => {
    const a = useMemories.getState();
    expect(a.add({ text: '   ' })).toBeNull();
    const id = a.add({ text: '  Pottery with Asha  ', people: ['a', 'a'], place: ' Dubai ' })!;
    const m = useMemories.getState().memories.find((x) => x.id === id)!;
    expect(m).toMatchObject({ text: 'Pottery with Asha', day: '2026-12-15', people: ['a'], place: 'Dubai', media: [], deletedAt: null });
  });

  it('MEM-02 update changes fields, keeps the day when not given, and refuses blank text', () => {
    const id = useMemories.getState().add({ text: 'One', day: '2026-12-01' })!;
    useMemories.getState().update(id, { text: 'Two', place: 'Home', journalDay: '2026-12-01' });
    expect(useMemories.getState().memories[0]).toMatchObject({ text: 'Two', place: 'Home', day: '2026-12-01', journalDay: '2026-12-01' });
    useMemories.getState().update(id, { text: '  ' });
    expect(useMemories.getState().memories[0]!.text).toBe('Two');
    useMemories.getState().update(id, { place: '' });
    expect(useMemories.getState().memories[0]!.place).toBeUndefined();
  });

  it('MEM-03 remove is a soft delete, the list leaves it out, and restore brings it back', () => {
    const id = useMemories.getState().add({ text: 'Gone' })!;
    useMemories.getState().remove(id);
    expect(useMemories.getState().memories).toHaveLength(1);
    expect(liveMemories(useMemories.getState())).toHaveLength(0);
    useMemories.getState().restore(id);
    expect(liveMemories(useMemories.getState())).toHaveLength(1);
  });

  it('MEM-04 the list is newest day first', () => {
    const a = useMemories.getState();
    a.add({ text: 'old', day: '2026-01-01' });
    a.add({ text: 'new', day: '2026-12-01' });
    a.add({ text: 'mid', day: '2026-06-01' });
    expect(liveMemories(useMemories.getState()).map((m) => m.text)).toEqual(['new', 'mid', 'old']);
  });

  it('MEM-05 the first-run seed has six memories, differs from empty, has no photos, one on today a year ago, and real squad ids', () => {
    const s = seed(useTestClock('2026-12-15T10:00:00', 'Asia/Dubai'));
    expect(s).not.toEqual(empty());
    expect(s.memories).toHaveLength(6);
    expect(s.memories.every((m) => m.media.length === 0)).toBe(true);
    expect(s.memories.some((m) => m.day === '2025-12-15')).toBe(true);
    expect(s.memories.flatMap((m) => m.people)).toEqual(expect.arrayContaining([seedId('squad', 'asha'), seedId('squad', 'nani')]));
    registry.seedAll(Date.now());
    expect(useMemories.getState().memories).toHaveLength(6);
  });
});

describe('memories logic', () => {
  it('MEM-06 groups by month with the newest month first', () => {
    const list = [mem('2026-12-14'), mem('2026-12-02'), mem('2026-11-30'), mem('2025-12-20')];
    const g = groupByMonth(list);
    expect(g.map((x) => [x.title, x.items.length])).toEqual([['December 2026', 2], ['November 2026', 1], ['December 2025', 1]]);
  });

  it('MEM-07 search matches text, place and a person name, every word, any case', () => {
    const list = [
      mem('2026-12-14', 'Pottery class', { people: ['a'], place: 'Dubai' }),
      mem('2026-12-13', 'Long walk', { people: ['k'], place: 'Jumeirah' }),
      mem('2026-12-12', 'Mango story', { people: ['n'] }),
    ];
    expect(searchMemories(list, 'pottery', people)).toHaveLength(1);
    expect(searchMemories(list, 'jumeirah', people).map((m) => m.text)).toEqual(['Long walk']);
    expect(searchMemories(list, 'NANI', people).map((m) => m.text)).toEqual(['Mango story']);
    expect(searchMemories(list, 'asha dubai', people)).toHaveLength(1);
    expect(searchMemories(list, 'asha jumeirah', people)).toHaveLength(0);
    expect(searchMemories(list, '  ', people)).toHaveLength(3);
  });

  it('MEM-08 the meta line reads day, with names, place and leaves out what is missing', () => {
    const d = formatDay('2026-12-14', 'short');
    expect(metaLine({ day: '2026-12-14', people: ['a'], place: 'Dubai' }, people)).toBe(`${d} · with Asha · Dubai`);
    expect(metaLine({ day: '2026-12-14', people: ['a', 'k', 'n'], place: undefined }, people)).toBe(`${d} · with Asha, Kabir and Nani`);
    expect(metaLine({ day: '2026-12-14', people: ['gone'], place: undefined }, people)).toBe(d);
  });

  it('MEM-09 On this day matches the same month and day in an earlier year, not this year', () => {
    const list = [mem('2025-12-15', 'a'), mem('2024-12-15', 'b'), mem('2026-12-15', 'today'), mem('2025-12-14', 'c')];
    expect(onThisDay(list, '2026-12-15').map((x) => [x.memory.text, x.years])).toEqual([['b', 2], ['a', 1]]);
    expect(onThisDayLabel(1)).toBe('On this day, 1 year ago');
    expect(onThisDayLabel(3)).toBe('On this day, 3 years ago');
  });

  it('MEM-10 29 February matches 28 February in a common year and 29 February in a leap year', () => {
    expect(yearsAgo('2024-02-29', '2025-02-28')).toBe(1);
    expect(yearsAgo('2024-02-29', '2025-03-01')).toBeNull();
    expect(yearsAgo('2024-02-29', '2028-02-29')).toBe(4);
    expect(yearsAgo('2024-02-29', '2028-02-28')).toBeNull();
    expect(yearsAgo('2024-02-29', '2024-02-29')).toBeNull();
  });

  it('MEM-11 a memory saved today is found by day, a removed one is not', () => {
    const a = mem('2026-12-15');
    expect(hasMemoryOn([a], '2026-12-15')).toBe(true);
    expect(hasMemoryOn([{ ...a, deletedAt: 5 }], '2026-12-15')).toBe(false);
    expect(hasMemoryOn([a], '2026-12-14')).toBe(false);
  });
});

describe('evening nudge', () => {
  const page = (day: string): JournalEntry => create<JournalEntry>({ day, text: 'Fine day', mood: 'Good', promptId: 0 }, 0);
  const snap = () => ({ journal: useJournal.getState(), nudges: { ...useNudges.getState(), tone: 'Gentle' }, memories: useMemories.getState() });

  it('MEM-12 with no page and no memory today the one journal ping also offers a memory and opens Journal', () => {
    const r = planJournal(snap() as never, Date.now());
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ title: "Write today's page", body: 'Two lines is enough. Or save one memory.', to: 'Journal' });
  });

  it('MEM-13 a memory saved today or a page today keeps the plain body', () => {
    useMemories.getState().add({ text: 'Today' });
    expect(planJournal(snap() as never, Date.now())[0]!.body).toBe('Two lines is enough.');
    useMemories.setState({ memories: [] });
    useJournal.setState({ entries: [page('2026-12-15')] });
    expect(planJournal(snap() as never, Date.now())[0]!.body).toBe('Two lines is enough.');
  });
});

describe('journal link', () => {
  it('MEM-15 a memory keeps the journal day it was linked to', () => {
    const id = useMemories.getState().add({ text: 'Linked', day: '2026-12-10', journalDay: '2026-12-10' })!;
    expect(useMemories.getState().memories.find((m) => m.id === id)!.journalDay).toBe('2026-12-10');
  });
});
