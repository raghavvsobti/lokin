// Memories and talking points: the list, the editor, the Person sections, the after-call sheet and the Today card.
import '@/features';
import * as router from 'expo-router';

import Main from '@/app/index';
import Memories from '@/app/Memories';
import MemoryEdit from '@/app/MemoryEdit';
import Person from '@/app/Person';
import { makeHabit } from '@/features/habits/__tests__/helpers';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { useJournal } from '@/features/journal/store';
import { liveMemories, useMemories } from '@/features/memories/store';
import { finishedTalk, openTalk, useSquad } from '@/features/squad/store';
import { seedId } from '@/lib/id';
import { formatDay } from '@/lib/format';
import { registry } from '@/lib/registry';
import { ToastHost } from '@/ui';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor, within } from '../render';

jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));
jest.mock('@/features/squad/logic', () => ({ ...jest.requireActual('@/features/squad/logic'), openWhatsApp: jest.fn(async () => 'app') }));
jest.mock('@/lib/media', () => ({
  ...jest.requireActual('@/lib/media'),
  pickMediaSome: jest.fn(),
  removeMedia: jest.fn(async () => undefined),
  commitDraft: jest.fn(async () => ({})),
  discardDraft: jest.fn(async () => undefined),
}));

jest.setTimeout(60_000);

const r = jest.requireMock('expo-router') as { router: { push: jest.Mock; back: jest.Mock }; useLocalSearchParams: jest.Mock };
const wa = (jest.requireMock('@/features/squad/logic') as { openWhatsApp: jest.Mock }).openWhatsApp;
const media = jest.requireMock('@/lib/media') as { pickMediaSome: jest.Mock; removeMedia: jest.Mock };
const params = (p: Record<string, string>) => r.useLocalSearchParams.mockReturnValue(p);
const ASHA = seedId('squad', 'asha');
const NANI = seedId('squad', 'nani');
const live = () => liveMemories(useMemories.getState());

beforeEach(() => {
  registry.resetAll();
  useTestClock('2026-12-15T10:00:00', 'Asia/Dubai');
  jest.clearAllMocks();
  params({});
});

describe('Memories list', () => {
  it('MEM-20 with none it says so and offers Save a memory', async () => {
    await renderScreen(<Memories />);
    expect(screen.getByText('Save the first one. A line is enough.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save a memory'));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/MemoryEdit', params: undefined });
  });

  it('MEM-21 the sample memories show by month, newest first, with the count and a meta line', async () => {
    registry.seedAll(Date.now());
    await renderScreen(<Memories />);
    expect(screen.getByText('6 kept')).toBeTruthy();
    expect(screen.getByText('December 2026')).toBeTruthy();
    expect(screen.getByText(`${formatDay('2026-12-09', 'short')} · with Asha · Dubai`)).toBeTruthy();
    expect(screen.getByText('Asha dragged me to a pottery class. My bowl came out lopsided and I love it.')).toBeTruthy();
  });

  it('MEM-22 search narrows by text, place and a person name', async () => {
    registry.seedAll(Date.now());
    await renderScreen(<Memories />);
    await fireEvent.changeText(screen.getByLabelText('Search memories'), 'jumeirah');
    expect(screen.getByText(/Long walk with Kabir/)).toBeTruthy();
    expect(screen.queryByText(/pottery class/)).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Search memories'), 'nani');
    expect(screen.getByText(/mango story/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Search memories'), 'zzz');
    expect(screen.getByText(/Nothing matches/)).toBeTruthy();
  });

  it('MEM-23 tapping a memory opens it by id', async () => {
    registry.seedAll(Date.now());
    await renderScreen(<Memories />);
    await fireEvent.press(screen.getByText(/mango story/));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/MemoryEdit', params: { id: seedId('memories', 'b') } });
  });

  it('MEM-24 opened with a person it shows only their memories and Show all clears it', async () => {
    registry.seedAll(Date.now());
    params({ person: NANI });
    await renderScreen(<Memories />);
    expect(screen.getByText('With Nani')).toBeTruthy();
    expect(screen.queryByText(/pottery class/)).toBeNull();
    await fireEvent.press(screen.getByText('Show all'));
    expect(screen.getByText(/pottery class/)).toBeTruthy();
  });
});

describe('MemoryEdit', () => {
  it('MEM-30 Save with no text asks for a line and saves nothing', async () => {
    await renderScreen(<MemoryEdit />);
    await fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText('Write a line first.')).toBeTruthy();
    expect(live()).toHaveLength(0);
  });

  it('MEM-31 a new memory saves with its day, people and place, shows the toast and goes back', async () => {
    registry.seedAll(Date.now());
    useMemories.setState({ memories: [] });
    await renderScreen(<><MemoryEdit /><ToastHost /></>);
    await fireEvent.changeText(screen.getByLabelText('What happened?'), 'Tea with Asha');
    await fireEvent.press(screen.getByText('Asha'));
    await fireEvent.changeText(screen.getByLabelText('Place'), 'Marina');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(live()).toHaveLength(1));
    expect(live()[0]).toMatchObject({ text: 'Tea with Asha', day: '2026-12-15', people: [ASHA], place: 'Marina', media: [] });
    expect(screen.getByText('Memory saved.')).toBeTruthy();
    expect(r.router.back).toHaveBeenCalled();
  });

  it('MEM-32 a person from the link is preselected', async () => {
    registry.seedAll(Date.now());
    params({ person: NANI });
    await renderScreen(<MemoryEdit />);
    await fireEvent.changeText(screen.getByLabelText('What happened?'), 'Called Nani');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(live().some((m) => m.text === 'Called Nani')).toBe(true));
    expect(live().find((m) => m.text === 'Called Nani')!.people).toEqual([NANI]);
  });

  it('MEM-33 editing changes the memory, and Delete asks first, then removes it with Undo', async () => {
    registry.seedAll(Date.now());
    const id = seedId('memories', 'b');
    params({ id });
    await renderScreen(<><MemoryEdit /><ToastHost /></>);
    expect(screen.getByText('Memory')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('What happened?'), 'Nani told the story');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(useMemories.getState().memories.find((m) => m.id === id)!.text).toBe('Nani told the story'));
    await fireEvent.press(screen.getByText('Delete'));
    expect(screen.getByText('Delete this memory?')).toBeTruthy();
    expect(live().some((m) => m.id === id)).toBe(true);
    await fireEvent.press(within(screen.getByText('Delete this memory?').parent!.parent!.parent!).getByText('Delete'));
    expect(live().some((m) => m.id === id)).toBe(false);
    await fireEvent.press(screen.getByText('Undo'));
    expect(live().some((m) => m.id === id)).toBe(true);
  });

  it('MEM-34 a missing id says it is gone', async () => {
    params({ id: 'missing' });
    await renderScreen(<MemoryEdit />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });

  it('MEM-35 a journal page for the day offers the link, and saving stores the day', async () => {
    useJournal.getState().saveDay('2026-12-15', { text: 'A page' });
    await renderScreen(<MemoryEdit />);
    await fireEvent.changeText(screen.getByLabelText('What happened?'), 'Linked one');
    await fireEvent.press(screen.getByText("Link to that day's journal page"));
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(live()).toHaveLength(1));
    expect(live()[0]!.journalDay).toBe('2026-12-15');
  });

  it('MEM-36 with no journal page for the day there is no link row', async () => {
    await renderScreen(<MemoryEdit />);
    expect(screen.queryByText("Link to that day's journal page")).toBeNull();
  });

  it('MEM-37 Add photo or video adds thumbnails that can be removed, and Save keeps the picks', async () => {
    const ref = { id: 'p1', kind: 'photo', mime: 'image/jpeg', path: 'media/tmp/d/p1.jpg', bytes: 10 };
    media.pickMediaSome.mockResolvedValue({ ok: true, value: [ref], failed: 0, picked: 1 });
    await renderScreen(<MemoryEdit />);
    await fireEvent.press(screen.getByLabelText('Add photo or video'));
    await waitFor(() => expect(screen.getAllByLabelText('Remove photo')).toHaveLength(1));
    expect(media.pickMediaSome).toHaveBeenCalledWith(expect.objectContaining({ feature: 'memories' }));
    await fireEvent.press(screen.getByLabelText('Remove photo'));
    expect(screen.queryByLabelText('Remove photo')).toBeNull();
    expect(media.removeMedia).toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Add photo or video'));
    await waitFor(() => expect(screen.getAllByLabelText('Remove photo')).toHaveLength(1));
    await fireEvent.changeText(screen.getByLabelText('What happened?'), 'With a photo');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(live()).toHaveLength(1));
    expect(live()[0]!.media.map((m) => m.id)).toEqual(['p1']);
  });

  it('MEM-39 a memory takes a video too, and Save keeps it', async () => {
    const video = { id: 'v1', kind: 'video', mime: 'video/mp4', path: 'media/tmp/d/v1.mp4', bytes: 10, durationMs: 42_000, createdAt: 1 };
    media.pickMediaSome.mockResolvedValue({ ok: true, value: [video], failed: 0, picked: 1 });
    await renderScreen(<MemoryEdit />);
    await fireEvent.press(screen.getByLabelText('Add photo or video'));
    await waitFor(() => expect(screen.getByLabelText('Video, 0:42')).toBeTruthy());
    await fireEvent.changeText(screen.getByLabelText('What happened?'), 'A clip');
    await fireEvent.press(screen.getByText('Save'));
    await waitFor(() => expect(live()).toHaveLength(1));
    expect(live()[0]!.media.map((m) => m.kind)).toEqual(['video']);
  });

  it('MEM-41 leaving with unsaved changes asks first, and leaving clean does not', async () => {
    await renderScreen(<MemoryEdit />);
    await fireEvent.press(screen.getByLabelText('Back to Memories'));
    expect(r.router.back).toHaveBeenCalledTimes(1);
    await fireEvent.changeText(screen.getByLabelText('What happened?'), 'Half a line');
    await fireEvent.press(screen.getByLabelText('Back to Memories'));
    expect(screen.getByText('Discard this memory?')).toBeTruthy();
    expect(r.router.back).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Discard'));
    expect(r.router.back).toHaveBeenCalledTimes(2);
  });

  it('MEM-38 more than 12 people adds a search over the chips', async () => {
    for (let i = 0; i < 13; i++) useSquad.getState().addPerson({ name: `Person ${i}`, rel: 'Friend' });
    await renderScreen(<MemoryEdit />);
    await fireEvent.changeText(screen.getByLabelText('Search people'), 'Person 12');
    expect(screen.getByText('Person 12')).toBeTruthy();
    expect(screen.queryByText('Person 3')).toBeNull();
  });
});

describe('Person: memories and talking points', () => {
  const open = async (id = ASHA) => {
    registry.seedAll(Date.now());
    params({ id });
    await renderScreen(<><Person /><ToastHost /></>);
  };

  it('MEM-40 shows the memories with that person, See all and the way to save one', async () => {
    await open();
    expect(screen.getByText('Memories with Asha')).toBeTruthy();
    expect(screen.getByText(/lopsided/)).toBeTruthy();
    expect(screen.queryByText(/Papa fixed/)).toBeNull();
    await fireEvent.press(screen.getAllByText('See all')[0]!);
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/Memories', params: { person: ASHA } });
    await fireEvent.press(screen.getByText('Save a memory with Asha'));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/MemoryEdit', params: { person: ASHA } });
  });

  it('TALK-01 addTalk trims, ignores blanks and gives the point an id and a time', () => {
    registry.seedAll(Date.now());
    const s = useSquad.getState();
    expect(s.addTalk(NANI, '  ')).toBeNull();
    const id = s.addTalk(NANI, '  Ask about the trip ')!;
    const t = useSquad.getState().people.find((p) => p.id === NANI)!.talk!.find((x) => x.id === id)!;
    expect(t).toMatchObject({ text: 'Ask about the trip', addedAt: Date.now() });
    expect(t.doneAt).toBeUndefined();
  });

  it('TALK-02 doneTalk ticks and unticks, and removeTalk drops the point', () => {
    registry.seedAll(Date.now());
    const find = () => useSquad.getState().people.find((p) => p.id === NANI)!;
    const id = find().talk![0]!.id;
    useSquad.getState().doneTalk(NANI, id, true);
    expect(openTalk(find())).toHaveLength(0);
    expect(finishedTalk(find()).map((t) => t.id)).toEqual([id]);
    useSquad.getState().doneTalk(NANI, id, false);
    expect(openTalk(find())).toHaveLength(1);
    useSquad.getState().removeTalk(NANI, id);
    expect(find().talk).toEqual([]);
  });

  it('TALK-03 the sample has talking points for two people and none for the rest', () => {
    registry.seedAll(Date.now());
    const withTalk = useSquad.getState().people.filter((p) => (p.talk ?? []).length > 0).map((p) => p.id);
    expect(withTalk.sort()).toEqual([ASHA, NANI].sort());
  });

  it('TALK-04 the Person page lists open points, ticking one moves it to a "1 done" line that expands', async () => {
    await open();
    expect(screen.getByText('Talking points')).toBeTruthy();
    expect(screen.getByText('Plan the Dubai weekend')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Plan the Dubai weekend'));
    expect(finishedTalk(useSquad.getState().people.find((p) => p.id === ASHA)!)).toHaveLength(1);
    expect(screen.getByText('1 done')).toBeTruthy();
    expect(screen.queryByText('Plan the Dubai weekend')).toBeNull();
    await fireEvent.press(screen.getByText('1 done'));
    expect(screen.getByText('Plan the Dubai weekend')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Plan the Dubai weekend'));
    expect(openTalk(useSquad.getState().people.find((p) => p.id === ASHA)!)).toHaveLength(2);
  });

  it('TALK-05 the add row adds a point and clears the field', async () => {
    await open();
    await fireEvent.changeText(screen.getByLabelText('Add a talking point'), 'Birthday gift ideas');
    await fireEvent.press(screen.getByLabelText('Add'));
    expect(screen.getByText('Birthday gift ideas')).toBeTruthy();
    expect(screen.getByLabelText('Add a talking point').props.value).toBe('');
  });

  it('TALK-06 holding a point asks, then removes it', async () => {
    await open();
    await fireEvent(screen.getByLabelText('Plan the Dubai weekend'), 'longPress');
    expect(screen.getByText('Remove this talking point?')).toBeTruthy();
    const removes = screen.getAllByText('Remove');
    await fireEvent.press(removes[removes.length - 1]!);
    expect(openTalk(useSquad.getState().people.find((p) => p.id === ASHA)!).map((t) => t.text)).toEqual(['Ask how the pottery class is going']);
  });

  it('TALK-07 We spoke logs the call, keeps the Undo toast and opens "Spoke to Asha" with the open points as ticks', async () => {
    await open();
    await fireEvent.press(screen.getByText('We spoke'));
    expect(screen.getByText('Spoke to Asha')).toBeTruthy();
    expect(screen.getByText('Logged.')).toBeTruthy();
    expect(screen.getByText('Anything to remember?')).toBeTruthy();
    const sheetTicks = screen.getAllByLabelText('Ask how the pottery class is going');
    await fireEvent.press(sheetTicks[sheetTicks.length - 1]!);
    expect(finishedTalk(useSquad.getState().people.find((p) => p.id === ASHA)!).map((t) => t.text)).toEqual(['Ask how the pottery class is going']);
  });

  it('TALK-20 Undo call in the Spoke to sheet removes the logged call and closes the sheet', async () => {
    await open();
    const calls = () => useSquad.getState().calls.filter((c) => c.personId === ASHA && c.deletedAt === null).length;
    const before = calls();
    await fireEvent.press(screen.getByText('We spoke'));
    expect(calls()).toBe(before + 1);
    await fireEvent.press(screen.getByText('Undo call'));
    expect(calls()).toBe(before);
    expect(screen.queryByText('Spoke to Asha')).toBeNull();
    expect(screen.getByText('Call removed.')).toBeTruthy();
  });

  it('TALK-08 "Save as memory" saves a memory with that person for today and closes', async () => {
    await open();
    await fireEvent.press(screen.getByText('We spoke'));
    await fireEvent.changeText(screen.getByLabelText('Anything to remember?'), 'She got the new job');
    await fireEvent.press(screen.getByText('Save as memory'));
    const m = live().find((x) => x.text === 'She got the new job')!;
    expect(m).toMatchObject({ people: [ASHA], day: '2026-12-15' });
    expect(screen.getByText('Memory saved.')).toBeTruthy();
  });

  it('TALK-09 "Ask next time" adds the line as a talking point, and an empty line adds nothing', async () => {
    await open();
    await fireEvent.press(screen.getByText('We spoke'));
    await fireEvent.press(screen.getByText('Ask next time'));
    expect(screen.getByText('Write a line first.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Anything to remember?'), 'How did the interview go');
    await fireEvent.press(screen.getByText('Ask next time'));
    expect(openTalk(useSquad.getState().people.find((p) => p.id === ASHA)!).map((t) => t.text)).toContain('How did the interview go');
  });

  it('TALK-10 someone with no points still gets the sheet, and Done closes it', async () => {
    await open(seedId('squad', 'kabir'));
    await fireEvent.press(screen.getByText('We spoke'));
    expect(screen.getByText('Spoke to Kabir')).toBeTruthy();
    await fireEvent.press(screen.getByText('Done'));
    expect(screen.queryByText('Spoke to Kabir')).toBeNull();
  });
});

describe('Today: On this day', () => {
  const setup = () => {
    registry.seedAll(Date.now());
    useHabits.setState({ ...habitsEmpty(), habits: [makeHabit({ id: 'gym', name: 'Gym', short: 'Gym', time: 420, order: 1, days: [true, true, true, true, true, true, true] })] });
  };

  it('MEM-50 a memory from this day last year shows with its label, the text and Open', async () => {
    setup();
    await renderScreen(<Main />);
    expect(screen.getByText('On this day, 1 year ago')).toBeTruthy();
    expect(screen.getByText('First day at the new gym. Terrified, went anyway.')).toBeTruthy();
    const card = screen.getByText('On this day, 1 year ago').parent!.parent!;
    await fireEvent.press(within(card).getByText('Open'));
    expect(r.router.push).toHaveBeenCalledWith({ pathname: '/MemoryEdit', params: { id: seedId('memories', 'f') } });
    expect(screen.queryByText(/Send to/)).toBeNull();
  });

  it('MEM-51 with exactly one person with a phone, Send to opens WhatsApp with the text', async () => {
    setup();
    useSquad.getState().updatePerson(ASHA, { phone: '+971501234567' });
    useMemories.getState().update(seedId('memories', 'f'), { people: [ASHA] });
    await renderScreen(<Main />);
    await fireEvent.press(screen.getByText('Send to Asha'));
    expect(wa).toHaveBeenCalledWith('First day at the new gym. Terrified, went anyway.', '+971501234567');
  });

  it('MEM-52 nothing on this day, or only a memory from today, hides the card', async () => {
    setup();
    useMemories.setState({ memories: [] });
    useMemories.getState().add({ text: 'Today only' });
    await renderScreen(<Main />);
    expect(screen.queryByText(/On this day/)).toBeNull();
  });
});
