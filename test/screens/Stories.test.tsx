// Stories: the list, the reading view, the editor, the Person section and the Today card.
import '@/features';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';

import Brain from '@/app/brain';
import Main from '@/app/index';
import Person from '@/app/Person';
import Stories from '@/app/Stories';
import Story from '@/app/Story';
import StoryEdit from '@/app/StoryEdit';
import { useJournal } from '@/features/journal/store';
import { useMemories } from '@/features/memories/store';
import { useSquad } from '@/features/squad/store';
import { featureOf } from '@/features/discover/catalog';
import { QUICK_ACTIONS } from '@/features/quick/actions';
import { liveStories, useStories } from '@/features/stories/store';
import { shareText } from '@/features/stories/logic';
import { formatDay } from '@/lib/format';
import { seedId } from '@/lib/id';
import type { MediaRef } from '@/lib/media';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor, within } from '../render';

jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));
jest.mock('@/features/squad/logic', () => ({ ...jest.requireActual('@/features/squad/logic'), openWhatsApp: jest.fn(async () => 'app') }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(async () => true), shareAsync: jest.fn(async () => undefined) }));
jest.mock('@/lib/media', () => ({
  ...jest.requireActual('@/lib/media'),
  pickMediaSome: jest.fn(),
  removeMedia: jest.fn(async () => undefined),
  commitDraft: jest.fn(async () => ({})),
  discardDraft: jest.fn(async () => undefined),
}));

jest.setTimeout(60_000);

const r = jest.requireMock('expo-router') as { router: { push: jest.Mock; back: jest.Mock; replace: jest.Mock; dismissTo: jest.Mock }; useLocalSearchParams: jest.Mock };
const wa = (jest.requireMock('@/features/squad/logic') as { openWhatsApp: jest.Mock }).openWhatsApp;
const media = jest.requireMock('@/lib/media') as { pickMediaSome: jest.Mock; removeMedia: jest.Mock };
const sharing = Sharing as unknown as { isAvailableAsync: jest.Mock; shareAsync: jest.Mock };
const params = (p: Record<string, string>) => r.useLocalSearchParams.mockReturnValue(p);
const ASHA = seedId('squad', 'asha');
const KABIR = seedId('squad', 'kabir');
const A = seedId('stories', 'a');
const B = seedId('stories', 'b');
const C = seedId('stories', 'c');
const live = () => liveStories(useStories.getState());
const photo = (id: string): MediaRef => ({ id, kind: 'photo', mime: 'image/jpeg', path: `media/tmp/d/${id}.jpg`, bytes: 10, createdAt: 1 });
const video = (id: string): MediaRef => ({ id, kind: 'video', mime: 'video/mp4', path: `media/tmp/d/${id}.mp4`, bytes: 10, durationMs: 42_000, createdAt: 1 });

beforeEach(() => {
  registry.resetAll();
  useSettings.setState({ region: 'GB' });
  useTestClock('2026-12-15T10:00:00', 'Asia/Dubai');
  jest.clearAllMocks();
  sharing.isAvailableAsync.mockResolvedValue(true);
  params({});
});

describe('Stories list', () => {
  it('STORY-20 with none it says so, and still offers both ways to start', async () => {
    await renderScreen(<Stories />);
    expect(screen.getByText('Your stories, in your words.')).toBeTruthy();
    expect(screen.getByText('Write the first one. The trip, the fight, the day it all changed.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Write a story'));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/StoryEdit', params: undefined });
    await fireEvent.press(screen.getByText('From memories'));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/StoryEdit', params: { from: 'memories' } });
  });

  it('STORY-21 the sample stories show as cards with tag, when, excerpt and who, newest first', async () => {
    registry.seedAll(Date.now());
    await renderScreen(<Stories />);
    expect(screen.getByText('4 stories you keep telling')).toBeTruthy();
    expect(screen.getByText('The day we flew off a mountain')).toBeTruthy();
    expect(screen.getByText('Travel · 22 Nov 2025')).toBeTruthy();
    expect(screen.getByText('with Asha, Kabir')).toBeTruthy();
    expect(screen.getByText(/Asha booked the paragliding trip/)).toBeTruthy();
    const titles = screen.getAllByText(/^(The day we flew|Nani and the mango|Rooftop dinner|How I met Kabir)/).map((n) => n.props.children);
    expect(titles).toEqual(['Rooftop dinner, no power', 'The day we flew off a mountain', 'How I met Kabir', 'Nani and the mango story']);
  });

  it('STORY-22 tapping a card opens the story by id', async () => {
    registry.seedAll(Date.now());
    await renderScreen(<Stories />);
    await fireEvent.press(screen.getByText('Nani and the mango story'));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/Story', params: { id: B } });
  });

  it('STORY-23 search narrows by title, body, place, a person and a tag', async () => {
    registry.seedAll(Date.now());
    await renderScreen(<Stories />);
    const q = screen.getByLabelText('Search stories');
    await fireEvent.changeText(q, 'fujairah');
    expect(screen.getByText('The day we flew off a mountain')).toBeTruthy();
    expect(screen.queryByText('Nani and the mango story')).toBeNull();
    await fireEvent.changeText(q, 'nani');
    expect(screen.getByText('Nani and the mango story')).toBeTruthy();
    await fireEvent.changeText(q, 'power went out');
    expect(screen.getByText('Rooftop dinner, no power')).toBeTruthy();
    await fireEvent.changeText(q, 'zzz');
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });

  it('STORY-24 the tag chips are All and the tags in use, one at a time', async () => {
    registry.seedAll(Date.now());
    await renderScreen(<Stories />);
    expect(screen.getByText('All')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Work' }));
    expect(screen.getByText('How I met Kabir')).toBeTruthy();
    expect(screen.queryByText('Nani and the mango story')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'All' }));
    expect(screen.getByText('Nani and the mango story')).toBeTruthy();
  });

  it('STORY-25 opened with a person it shows only their stories and Show all clears it', async () => {
    registry.seedAll(Date.now());
    params({ person: seedId('squad', 'nani') });
    await renderScreen(<Stories />);
    expect(screen.getByText('With Nani')).toBeTruthy();
    expect(screen.queryByText('Rooftop dinner, no power')).toBeNull();
    await fireEvent.press(screen.getByText('Show all'));
    expect(screen.getByText('Rooftop dinner, no power')).toBeTruthy();
  });
});

describe('Story', () => {
  const open = async (id = C) => {
    registry.seedAll(Date.now());
    params({ id });
    await renderScreen(<><Story /><ToastHost /></>);
  };

  it('STORY-30 shows the title, when, place, people and the body', async () => {
    await open(A);
    expect(screen.getByText('The day we flew off a mountain')).toBeTruthy();
    expect(screen.getByText('22 Nov 2025 · Fujairah')).toBeTruthy();
    expect(screen.getByText('with Asha, Kabir')).toBeTruthy();
    expect(screen.getByText(/Then the ground just fell away/)).toBeTruthy();
  });

  it('STORY-31 a story made from memories names them as chips that open the memory', async () => {
    await open(C);
    expect(screen.getByText('Made from 2 memories')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/Rohan's rooftop dinner/));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/MemoryEdit', params: { id: seedId('memories', 'e') } });
  });

  it('STORY-32 linked journal days open that day in Journal', async () => {
    useJournal.getState().saveDay('2026-12-10', { text: 'A page' });
    registry.seedAll(Date.now());
    useStories.getState().update(A, { journalDays: ['2026-12-10', '2026-12-01'] });
    params({ id: A });
    await renderScreen(<Story />);
    await fireEvent.press(screen.getByLabelText(formatDay('2026-12-10', 'long')));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/Journal', params: { day: '2026-12-10' } });
    expect(screen.queryByLabelText(formatDay('2026-12-01', 'long'))).toBeNull();
  });

  it('STORY-33 Share as text hands the share text to the system', async () => {
    const spy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as never);
    await open(A);
    await fireEvent.press(screen.getByText('Share'));
    expect(screen.getByText('Share this story')).toBeTruthy();
    await fireEvent.press(screen.getByText('Share as text'));
    const s = useStories.getState().stories.find((x) => x.id === A)!;
    expect(spy).toHaveBeenCalledWith({ message: shareText(s, ['Asha Rao', 'Kabir']) });
    expect(screen.queryByText('Share the cover photo')).toBeNull();
    spy.mockRestore();
  });

  it('STORY-34 Send to opens WhatsApp for each person with a phone, and only them', async () => {
    registry.seedAll(Date.now());
    useSquad.getState().updatePerson(ASHA, { phone: '+971501234567' });
    params({ id: A });
    await renderScreen(<Story />);
    await fireEvent.press(screen.getByText('Share'));
    expect(screen.queryByText('Send to Kabir')).toBeNull();
    await fireEvent.press(screen.getByText('Send to Asha'));
    const s = useStories.getState().stories.find((x) => x.id === A)!;
    expect(wa).toHaveBeenCalledWith(shareText(s, ['Asha Rao', 'Kabir']), '+971501234567');
  });

  it('STORY-35 Share the cover photo shows only with a photo, and only when sharing is available', async () => {
    registry.seedAll(Date.now());
    useStories.getState().update(A, { media: [video('v1'), photo('p1')] });
    params({ id: A });
    await renderScreen(<Story />);
    await fireEvent.press(screen.getByText('Share'));
    await fireEvent.press(await screen.findByText('Share the cover photo'));
    expect(sharing.shareAsync).toHaveBeenCalledWith(expect.stringContaining('p1.jpg'), expect.objectContaining({ mimeType: 'image/jpeg' }));
    await screen.unmount();
    sharing.isAvailableAsync.mockResolvedValue(false);
    await renderScreen(<Story />);
    await fireEvent.press(screen.getByText('Share'));
    expect(screen.queryByText('Share the cover photo')).toBeNull();
    await screen.unmount();
    sharing.isAvailableAsync.mockResolvedValue(true);
    useStories.getState().update(A, { media: [video('v1')] });
    await renderScreen(<Story />);
    await fireEvent.press(screen.getByText('Share'));
    expect(screen.queryByText('Share the cover photo')).toBeNull();
  });

  it('STORY-36 Edit opens the editor, and a missing story says it is gone', async () => {
    await open(A);
    await fireEvent.press(screen.getByText('Edit'));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/StoryEdit', params: { id: A } });
    await screen.unmount();
    params({ id: 'missing' });
    await renderScreen(<Story />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });
});

describe('StoryEdit', () => {
  const save = () => fireEvent.press(screen.getByText('Save'));

  it('STORY-40 Save with no title or no story asks for it and saves nothing', async () => {
    await renderScreen(<StoryEdit />);
    await save();
    expect(screen.getByText('Give it a title.')).toBeTruthy();
    expect(screen.getByText('Write the story first.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'A title');
    await save();
    expect(screen.queryByText('Give it a title.')).toBeNull();
    expect(screen.getByText('Write the story first.')).toBeTruthy();
    expect(live()).toHaveLength(0);
  });

  it('STORY-41 a new story saves with title, body, when, people, tags, a photo and a video, then opens the story', async () => {
    registry.seedAll(Date.now());
    useStories.setState({ stories: [] });
    media.pickMediaSome.mockResolvedValue({ ok: true, value: [photo('p1'), video('v1')], failed: 0, picked: 2 });
    await renderScreen(<><StoryEdit /><ToastHost /></>);
    expect(screen.getByText('New story')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Rain in Goa');
    await fireEvent.changeText(screen.getByLabelText('Story'), 'It poured for three days.');
    await fireEvent.press(screen.getByText('A day'));
    await fireEvent.press(screen.getByText('Asha'));
    await fireEvent.press(screen.getByText('Travel'));
    await fireEvent.press(screen.getByText('Add a tag'));
    await fireEvent.changeText(screen.getByLabelText('New tag'), 'Monsoon');
    await fireEvent.press(screen.getByText('Add tag'));
    await fireEvent.press(screen.getByLabelText('Add photo or video'));
    await waitFor(() => expect(screen.getByLabelText('Remove video, 0:42, 2 of 2')).toBeTruthy());
    expect(media.pickMediaSome).toHaveBeenCalledWith(expect.objectContaining({ feature: 'stories', max: 20 }));
    await save();
    await waitFor(() => expect(live()).toHaveLength(1));
    expect(live()[0]).toMatchObject({ title: 'Rain in Goa', body: 'It poured for three days.', people: [ASHA], tags: ['Travel', 'Monsoon'], when: { from: '2026-12-15' } });
    expect(live()[0]!.media.map((m) => m.kind)).toEqual(['photo', 'video']);
    expect(screen.getByText('Story saved.')).toBeTruthy();
    expect(r.router.replace).toHaveBeenCalledWith({ pathname: '/Story', params: { id: live()[0]!.id } });
  });

  it('STORY-42 the cover row picks a photo, and a removed cover falls back', async () => {
    media.pickMediaSome.mockResolvedValue({ ok: true, value: [photo('p1'), photo('p2')], failed: 0, picked: 2 });
    await renderScreen(<StoryEdit />);
    expect(screen.queryByText('Cover')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Add photo or video'));
    await waitFor(() => expect(screen.getByText('Cover')).toBeTruthy());
    await fireEvent.press(screen.getByRole('radio', { name: 'Photo 2' }));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Two photos');
    await fireEvent.changeText(screen.getByLabelText('Story'), 'Body');
    await save();
    await waitFor(() => expect(live()).toHaveLength(1));
    expect(live()[0]!.cover).toBe('p2');
  });

  it('STORY-43 editing changes the story, and Delete asks first, then removes it with Undo', async () => {
    registry.seedAll(Date.now());
    params({ id: B });
    await renderScreen(<><StoryEdit /><ToastHost /></>);
    expect(screen.getByText('Edit story')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Nani and the mangoes');
    await save();
    await waitFor(() => expect(useStories.getState().stories.find((s) => s.id === B)!.title).toBe('Nani and the mangoes'));
    await fireEvent.press(screen.getByText('Delete'));
    expect(screen.getByText('Delete this story?')).toBeTruthy();
    expect(live().some((s) => s.id === B)).toBe(true);
    await fireEvent.press(within(screen.getByText('Delete this story?').parent!.parent!.parent!).getByText('Delete'));
    expect(live().some((s) => s.id === B)).toBe(false);
    await fireEvent.press(screen.getByText('Undo'));
    expect(live().some((s) => s.id === B)).toBe(true);
  });

  it('STORY-44 a missing id says it is gone', async () => {
    params({ id: 'missing' });
    await renderScreen(<StoryEdit />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });

  it('STORY-45 leaving with unsaved changes asks first, and leaving clean does not', async () => {
    await renderScreen(<StoryEdit />);
    await fireEvent.press(screen.getByLabelText('Back to Stories'));
    expect(r.router.back).toHaveBeenCalledTimes(1);
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Half written');
    await fireEvent.press(screen.getByLabelText('Back to Stories'));
    expect(screen.getByText('Discard this story?')).toBeTruthy();
    expect(r.router.back).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Discard'));
    expect(r.router.back).toHaveBeenCalledTimes(2);
  });

  it('STORY-46 From memories opens the picker, and picking fills the story from them', async () => {
    registry.seedAll(Date.now());
    const m = useMemories.getState();
    const e = seedId('memories', 'e');
    const d = seedId('memories', 'd');
    const mine: MediaRef = { id: 'p9', kind: 'photo', mime: 'image/jpeg', path: 'media/memories/p9.jpg', bytes: 1, createdAt: 1 };
    m.update(e, { media: [mine] });
    params({ from: 'memories' });
    await renderScreen(<StoryEdit />);
    expect(screen.getByText('Pick memories')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Search memories'), 'bike');
    expect(screen.queryByText(/rooftop dinner/)).toBeNull();
    await fireEvent.press(screen.getByText(/Papa fixed the bike/));
    await fireEvent.changeText(screen.getByLabelText('Search memories'), '');
    await fireEvent.press(screen.getByText(/rooftop dinner/));
    await fireEvent.press(screen.getByText('Use these memories'));
    expect(screen.queryByText('Pick memories')).toBeNull();
    expect(screen.getByLabelText('Title').props.value).toBe('');
    const body = String(screen.getByLabelText('Story').props.value);
    expect(body.indexOf("Rohan's rooftop")).toBeGreaterThanOrEqual(0);
    expect(body.indexOf("Rohan's rooftop")).toBeLessThan(body.indexOf('Papa fixed'));
    expect(body).toContain('\n\n');
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Two moments');
    await save();
    await waitFor(() => expect(live().some((s) => s.title === 'Two moments')).toBe(true));
    const made = live().find((s) => s.title === 'Two moments')!;
    expect(made.memoryIds.sort()).toEqual([d, e].sort());
    expect(made.people.sort()).toEqual([seedId('squad', 'papa'), seedId('squad', 'rohan'), ASHA].sort());
    const day = (id: string) => useMemories.getState().memories.find((x) => x.id === id)!.day;
    expect(made.when).toEqual({ from: day(e), to: day(d) });
    expect(made.media).toEqual([mine]);
    expect(useMemories.getState().memories.find((x) => x.id === e)!.media).toEqual([mine]);
    expect(media.removeMedia).not.toHaveBeenCalled();
  });

  it('STORY-47 removing a photo from a story keeps the file a memory still uses, and deletes one nobody else uses', async () => {
    registry.seedAll(Date.now());
    const shared: MediaRef = { id: 'sh', kind: 'photo', mime: 'image/jpeg', path: 'media/memories/sh.jpg', bytes: 1, createdAt: 1 };
    const mine: MediaRef = { id: 'mi', kind: 'photo', mime: 'image/jpeg', path: 'media/stories/mi.jpg', bytes: 1, createdAt: 1 };
    useMemories.getState().update(seedId('memories', 'e'), { media: [shared] });
    useStories.getState().update(B, { media: [shared, mine] });
    params({ id: B });
    await renderScreen(<StoryEdit />);
    await fireEvent.press(screen.getByLabelText('Remove photo 1 of 2'));
    await fireEvent.press(screen.getByLabelText('Remove photo'));
    await save();
    await waitFor(() => expect(useStories.getState().stories.find((s) => s.id === B)!.media).toEqual([]));
    expect(media.removeMedia).toHaveBeenCalledTimes(1);
    expect(media.removeMedia.mock.calls[0]![0]).toEqual([mine]);
  });

  it('STORY-48 the link rows pick memories and journal days', async () => {
    registry.seedAll(Date.now());
    useJournal.getState().saveDay('2026-12-10', { text: 'A page' });
    params({ id: B });
    await renderScreen(<StoryEdit />);
    await fireEvent.press(screen.getByText('Linked memories'));
    await fireEvent.press(screen.getByText(/Long walk with Kabir/));
    await fireEvent.press(screen.getByText('Done'));
    await fireEvent.press(screen.getByText('Linked journal days'));
    await fireEvent.press(screen.getByText(formatDay('2026-12-10', 'long')));
    await fireEvent.press(screen.getByText('Done'));
    await save();
    await waitFor(() => expect(useStories.getState().stories.find((s) => s.id === B)!.journalDays).toEqual(['2026-12-10']));
    expect(useStories.getState().stories.find((s) => s.id === B)!.memoryIds).toEqual([seedId('memories', 'b'), seedId('memories', 'c')]);
  });
});

describe('Files in use', () => {
  it('STORY-61 a deleted story still counts: removing the shared photo from the memory keeps the file', async () => {
    registry.seedAll(Date.now());
    const P: MediaRef = { id: 'sp', kind: 'photo', mime: 'image/jpeg', path: 'media/memories/sp.jpg', bytes: 1, createdAt: 1 };
    const M = seedId('memories', 'e');
    useMemories.getState().update(M, { media: [P] });
    useStories.getState().update(A, { media: [P] });
    useStories.getState().remove(A);
    params({ id: M });
    const MemoryEdit = (require('@/app/MemoryEdit') as { default: () => React.JSX.Element }).default;
    await renderScreen(<MemoryEdit />);
    await fireEvent.press(screen.getByLabelText('Remove photo'));
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useMemories.getState().memories.find((m) => m.id === M)!.media).toEqual([]));
    expect(media.removeMedia).not.toHaveBeenCalled();
  });
});

describe('Person and Today', () => {
  it('STORY-50 a person page lists the stories with them, See all opens Stories for them, and none hides it', async () => {
    registry.seedAll(Date.now());
    params({ id: KABIR });
    await renderScreen(<Person />);
    expect(screen.getByText('Stories with Kabir')).toBeTruthy();
    expect(screen.getByText('The day we flew off a mountain')).toBeTruthy();
    const group = screen.getByText('Stories with Kabir');
    expect(group).toBeTruthy();
    await fireEvent.press(screen.getAllByText('See all').pop()!);
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/Stories', params: { person: KABIR } });
    await fireEvent.press(screen.getByText('The day we flew off a mountain'));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/Story', params: { id: A } });
    await screen.unmount();
    params({ id: seedId('squad', 'papa') });
    useStories.setState({ stories: [] });
    await renderScreen(<Person />);
    expect(screen.queryByText('Stories with Papa')).toBeNull();
  });

  it('STORY-51 a story from this day in an earlier year shows a small card with Open', async () => {
    registry.seedAll(Date.now());
    useStories.getState().update(A, { when: { from: '2025-12-15' } });
    await renderScreen(<Main />);
    expect(screen.getByText('A story from this day, 1 year ago')).toBeTruthy();
    await fireEvent.press(within(screen.getByText('A story from this day, 1 year ago').parent!.parent!).getByText('Open'));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/Story', params: { id: A } });
  });

  it('STORY-52 a story from today or another day leaves the card out', async () => {
    registry.seedAll(Date.now());
    useStories.getState().update(A, { when: { from: '2026-12-15' } });
    await renderScreen(<Main />);
    expect(screen.queryByText(/A story from this day/)).toBeNull();
  });
});

describe('Wire-ups', () => {
  it('STORY-60 the Brain tab has a Stories row, the catalog and Quick add know Stories', async () => {
    registry.seedAll(Date.now());
    await renderScreen(<Brain />);
    await fireEvent.press(screen.getByText('Stories'));
    expect(screen.getByText('4 stories')).toBeTruthy();
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/Stories', params: undefined });
    expect(featureOf('Stories')).toMatchObject({ area: 'learn', name: 'Stories', words: expect.stringContaining('kisse') });
    const q = QUICK_ACTIONS.find((a) => a.id === 'story')!;
    expect(q).toMatchObject({ label: 'Write a story', kind: 'open' });
    expect(q.run()).toMatchObject({ to: 'StoryEdit' });
  });
});
