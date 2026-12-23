import '@/features';
import { seedId } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { useMemories, type Memory } from '@/features/memories/store';
import { useSquad } from '@/features/squad/store';
import { useSettings } from '@/lib/settings';
import { useTestClock } from '../../../../test/clock';
import { bottomLine, deletableMedia, excerpt, filterByTag, fromMemories, searchStories, shareText, sortStories, tagColor, tagsInUse, whenText } from '../logic';
import { empty, findStory, liveStories, seed, useStories, type Story } from '../store';

const people = [{ id: 'a', name: 'Asha Rao' }, { id: 'k', name: 'Kabir' }];
const story = (extra: Partial<Story> = {}): Story => create<Story>({ title: 'T', body: 'B', when: null, people: [], tags: [], media: [], memoryIds: [], journalDays: [], ...extra }, 1);
const ref = (id: string, kind: MediaRef['kind'] = 'photo'): MediaRef => ({ id, kind, path: `media/stories/${id}.jpg`, mime: kind === 'photo' ? 'image/jpeg' : 'video/mp4', bytes: 1, createdAt: 1 });
const mem = (id: string, day: string, text: string, extra: Partial<Memory> = {}): Memory => create<Memory>({ id, text, day, people: [], media: [], ...extra }, 1);

beforeEach(() => { registry.resetAll(); useSettings.setState({ region: 'GB' }); useTestClock('2026-12-15T10:00:00', 'Asia/Dubai'); });

describe('stories store', () => {
  it('STORY-01 add saves a trimmed story, and a blank title or body saves nothing', () => {
    const a = useStories.getState();
    expect(a.add({ title: '  ', body: 'x' })).toBeNull();
    expect(a.add({ title: 'x', body: '   ' })).toBeNull();
    const id = a.add({ title: '  The flight  ', body: ' Up we went ', people: ['a', 'a'], place: ' Fujairah ', tags: [' Travel ', 'travel', ''], when: { from: '2025-11-22', to: '2025-11-22' } })!;
    expect(useStories.getState().stories.find((s) => s.id === id)).toMatchObject({
      title: 'The flight', body: 'Up we went', people: ['a'], place: 'Fujairah', tags: ['Travel'], when: { from: '2025-11-22' }, media: [], memoryIds: [], journalDays: [], deletedAt: null,
    });
  });

  it('STORY-02 update changes fields, refuses a blank title or body, and a cover must be one of the media', () => {
    const id = useStories.getState().add({ title: 'One', body: 'Body', media: [ref('p1'), ref('v1', 'video')], cover: 'p1' })!;
    const get = () => useStories.getState().stories[0]!;
    expect(get().cover).toBe('p1');
    useStories.getState().update(id, { title: 'Two', place: 'Home', tags: ['Funny'], memoryIds: ['m1', 'm1'], journalDays: ['2026-12-02', '2026-12-01'] });
    expect(get()).toMatchObject({ title: 'Two', place: 'Home', tags: ['Funny'], memoryIds: ['m1'], journalDays: ['2026-12-01', '2026-12-02'] });
    useStories.getState().update(id, { title: ' ' });
    useStories.getState().update(id, { body: '' });
    expect(get()).toMatchObject({ title: 'Two', body: 'Body' });
    useStories.getState().update(id, { media: [ref('v1', 'video')] });
    expect(get().cover).toBeUndefined();
    useStories.getState().update(id, { place: '' });
    expect(get().place).toBeUndefined();
    useStories.getState().update(id, { when: { from: '2025-03-05', to: '2025-03-01' } });
    expect(get().when).toEqual({ from: '2025-03-01', to: '2025-03-05' });
  });

  it('STORY-03 remove is a soft delete, the list leaves it out and findStory cannot open it, and restore brings it back', () => {
    const id = useStories.getState().add({ title: 'Gone', body: 'x' })!;
    useStories.getState().remove(id);
    expect(useStories.getState().stories).toHaveLength(1);
    expect(liveStories(useStories.getState())).toHaveLength(0);
    expect(findStory(useStories.getState(), id)).toBeUndefined();
    useStories.getState().restore(id);
    expect(findStory(useStories.getState(), id)?.title).toBe('Gone');
  });

  it('STORY-04 the sample has four stories, differs from empty, has no media, and its ids are real', () => {
    const at = useTestClock('2026-12-15T10:00:00', 'Asia/Dubai');
    const s = seed(at);
    expect(s).not.toEqual(empty());
    expect(s.stories).toHaveLength(4);
    expect(s.stories.every((x) => x.media.length === 0)).toBe(true);
    registry.seedAll(at);
    const real = new Set(useMemories.getState().memories.map((m) => m.id));
    const stories = useStories.getState().stories;
    expect(stories).toHaveLength(4);
    expect(stories.flatMap((x) => x.memoryIds).every((id) => real.has(id))).toBe(true);
    expect(stories.some((x) => x.memoryIds.length === 2)).toBe(true);
    expect(stories.flatMap((x) => x.people)).toEqual(expect.arrayContaining([seedId('squad', 'asha'), seedId('squad', 'nani')]));
    expect(new Set(stories.flatMap((x) => x.tags)).size).toBeGreaterThan(3);
    const people = new Set(useSquad.getState().people.map((p) => p.id));
    expect(stories.flatMap((x) => x.people).every((id) => people.has(id))).toBe(true);
  });
});

describe('stories logic', () => {
  it('STORY-05 search matches title, body, place, a person name and a tag, every word, any case', () => {
    const list = [
      story({ title: 'Mountain flight', body: 'We jumped', people: ['a'], place: 'Fujairah', tags: ['Travel'] }),
      story({ title: 'Dinner', body: 'Power went out on the roof', people: ['k'], tags: ['Friends'] }),
    ];
    expect(searchStories(list, 'mountain', people).map((s) => s.title)).toEqual(['Mountain flight']);
    expect(searchStories(list, 'ROOF', people).map((s) => s.title)).toEqual(['Dinner']);
    expect(searchStories(list, 'fujairah', people)).toHaveLength(1);
    expect(searchStories(list, 'kabir', people).map((s) => s.title)).toEqual(['Dinner']);
    expect(searchStories(list, 'asha travel', people)).toHaveLength(1);
    expect(searchStories(list, 'asha friends', people)).toHaveLength(0);
    expect(searchStories(list, '  ', people)).toHaveLength(2);
  });

  it('STORY-06 the tag filter keeps stories with that tag in any case, and tagsInUse counts them', () => {
    const list = [story({ tags: ['Travel', 'Funny'] }), story({ tags: ['travel'] }), story({ tags: ['Work'] }), story()];
    expect(filterByTag(list, 'TRAVEL')).toHaveLength(2);
    expect(filterByTag(list, null)).toHaveLength(4);
    expect(tagsInUse(list)).toEqual(['Travel', 'Funny', 'Work']);
  });

  it('STORY-07 sort is newest first by when it happened, then newest saved, and no date goes by the day saved', () => {
    const a = story({ title: 'old', when: { from: '2019-06-01' } });
    const b = story({ title: 'new', when: { from: '2025-11-22' } });
    const c = { ...story({ title: 'same day later', when: { from: '2025-11-22' } }), createdAt: 9 };
    const d = { ...story({ title: 'undated' }), createdAt: Date.parse('2026-12-01T10:00:00Z') };
    expect(sortStories([a, b, c, d]).map((s) => s.title)).toEqual(['undated', 'same day later', 'new', 'old']);
  });

  it('STORY-08 whenText reads a day, a month, a year, months to months, a free stretch and no date', () => {
    expect(whenText({ from: '2025-11-22' })).toBe('22 Nov 2025');
    expect(whenText({ from: '2025-11-22', to: '2025-11-22' })).toBe('22 Nov 2025');
    expect(whenText({ from: '2025-11-01', to: '2025-11-30' })).toBe('Nov 2025');
    expect(whenText({ from: '2019-01-01', to: '2019-12-31' })).toBe('2019');
    expect(whenText({ from: '2024-12-01', to: '2025-01-31' })).toBe('Dec 2024 to Jan 2025');
    expect(whenText({ from: '2025-11-22', to: '2025-12-03' })).toBe('22 Nov 2025 to 3 Dec 2025');
    expect(whenText(null)).toBe('');
  });

  it('STORY-09 excerpt keeps short text, and cuts long text after a whole word with an ellipsis', () => {
    expect(excerpt('Short one.', 40)).toBe('Short one.');
    expect(excerpt('Hello brave new world of words', 14)).toBe('Hello brave…');
    expect(excerpt('Hello brave new world', 11)).toBe('Hello brave…');
    expect(excerpt('One\n\ntwo   three four', 9)).toBe('One two…');
    expect(excerpt('Supercalifragilistic', 5)).toBe('Super…');
  });

  it('STORY-10 shareText is the title, the when and place line, the body, then Saved in Betterish', () => {
    const s = story({ title: 'The flight', body: 'Up we went.\n\nDown too.', when: { from: '2025-11-22' }, place: 'Fujairah' });
    expect(shareText(s, [])).toBe('The flight\n\n22 Nov 2025 · Fujairah\n\nUp we went.\n\nDown too.\n\nSaved in Betterish');
    expect(shareText(s, ['Asha Rao', 'Kabir'])).toBe('The flight\n\n22 Nov 2025 · Fujairah · with Asha, Kabir\n\nUp we went.\n\nDown too.\n\nSaved in Betterish');
    expect(shareText(story({ title: 'No date', body: 'Body' }), [])).toBe('No date\n\nBody\n\nSaved in Betterish');
  });

  it('STORY-11 a tag keeps the same colour, a known tag has its own, and no tag has none', () => {
    expect(tagColor('Travel')).toBe(tagColor(' travel '));
    expect(tagColor('Gardening')).toBe(tagColor('gardening'));
    expect(tagColor(undefined)).toBeNull();
    expect(['pop', 'rose', 'sky', 'butter', 'sand', 'mint']).toContain(tagColor('Gardening'));
  });

  it('STORY-12 the card bottom line names the people and counts photos and videos', () => {
    const s = story({ people: ['a', 'k'], media: [ref('1'), ref('2'), ref('3'), ref('4', 'video')] });
    expect(bottomLine(s, people)).toBe('with Asha, Kabir · 3 photos · 1 video');
    expect(bottomLine(story(), people)).toBe('');
  });
});

describe('from memories', () => {
  it('STORY-13 the body is the texts oldest first, people are the union, the dates run first to last', () => {
    const r = fromMemories([
      mem('m2', '2026-12-09', 'Second', { people: ['k', 'a'], place: 'Dubai', journalDay: '2026-12-09' }),
      mem('m1', '2026-11-14', 'First', { people: ['a'] }),
    ]);
    expect(r.body).toBe('First\n\nSecond');
    expect(r.people).toEqual(['a', 'k']);
    expect(r.when).toEqual({ from: '2026-11-14', to: '2026-12-09' });
    expect(r.memoryIds).toEqual(['m1', 'm2']);
    expect(r.place).toBe('Dubai');
    expect(r.journalDays).toEqual(['2026-12-09']);
    expect(fromMemories([mem('m1', '2026-11-14', 'Only')]).when).toEqual({ from: '2026-11-14' });
  });

  it('STORY-14 the media are the same refs the memories hold, not copies, and a shared one comes once', () => {
    const shared = ref('p1');
    const m1 = mem('m1', '2026-11-14', 'a', { media: [shared, ref('v1', 'video')] });
    const m2 = mem('m2', '2026-11-15', 'b', { media: [shared] });
    const r = fromMemories([m1, m2]);
    expect(r.media).toHaveLength(2);
    expect(r.media[0]).toBe(shared);
  });

  it('STORY-15 removing media from a story never deletes a file a memory or another story still uses', () => {
    const a = ref('p1');
    const b = ref('p2');
    const c = ref('p3');
    expect(deletableMedia([a, b, c], [], [])).toEqual([a, b, c]);
    expect(deletableMedia([a, b, c], [c], [a])).toEqual([b]);
    expect(deletableMedia([{ ...a, id: 'copy' }], [], [a])).toEqual([]);
  });
});
