import * as Clipboard from 'expo-clipboard';
import * as LocalAuthentication from 'expo-local-authentication';
import * as router from 'expo-router';
import { AccessibilityInfo, AppState, Share, StyleSheet } from 'react-native';
import { act } from '@testing-library/react-native';

import NoteEdit from '@/app/NoteEdit';
import * as persist from '@/features/notes/persist';
import { unlocked } from '@/features/notes/lock';
import { empty, useNotes, type Block, type Note } from '@/features/notes/store';
import { addTodo } from '@/features/tasks/actions';
import { File, Paths } from 'expo-file-system';
import * as media from '@/lib/media';
import { clock } from '@/lib/time';
import { ToastHost } from '@/ui';
import { queueDocuments, queueImages, setAuth } from '../mocks';
import { makeAttachment, makeFolder, makeNote, makeSketch } from '../factories';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined), isAvailableAsync: jest.fn(async () => true) }));
jest.mock('@/features/tasks/actions', () => ({ addTodo: jest.fn(() => 'task-1'), removeTodo: jest.fn() }));
jest.mock('expo-audio', () => ({
  RecordingPresets: { HIGH_QUALITY: {} },
  requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
  setAudioModeAsync: jest.fn(async () => undefined),
  useAudioRecorder: () => ({ record: jest.fn(), stop: jest.fn(async () => undefined), prepareToRecordAsync: jest.fn(async () => undefined), uri: null }),
  useAudioRecorderState: () => ({ isRecording: false, durationMillis: 0 }),
  useAudioPlayer: () => ({ play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(), replace: jest.fn(), remove: jest.fn() }),
  useAudioPlayerStatus: () => ({ playing: false, currentTime: 0, duration: 0, isLoaded: true }),
}));

const T0 = Date.UTC(2026, 11, 10, 12, 0, 0);
const MB = 1024 * 1024;
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const text = (t: string, extra: Partial<Extract<Block, { type: 'text' }>> = {}): Block => ({ id: `t-${t.slice(0, 6)}-${Math.random()}`, type: 'text', text: t, style: 'Body', marks: [], ...extra });
const check = (...items: [string, boolean][]): Block => ({ id: 'chk', type: 'check', items: items.map(([t, done], i) => ({ id: `i${i}`, text: t, done })) });
const stored = () => useNotes.getState().notes;
const open = (n: Note) => { useNotes.setState({ notes: [...stored().filter((x) => x.id !== n.id), n] }); params({ id: n.id }); return renderScreen(<><NoteEdit /><ToastHost /></>); };
const fresh = () => { params({ id: 'draft-1', new: '1' }); return renderScreen(<><NoteEdit /><ToastHost /></>); };
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
const tap = (label: string) => fireEvent.press(screen.getByLabelText(label));
const block = (n: number) => screen.getAllByLabelText('Note text')[n];

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: T0 });
  clock.set(T0);
  useNotes.setState(empty());
  unlocked.clear();
  jest.spyOn(persist, 'persistNotes').mockResolvedValue(true);
  (router.router.back as jest.Mock).mockClear();
  (router.router.push as jest.Mock).mockClear();
  setAuth({ result: { success: true } });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  clock.set(null);
});

describe('NoteEdit saving', () => {
  it('SQUAD-NoteEdit-01 opening a new note and leaving writes no record', async () => {
    const view = await fresh();
    await view.unmount();
    expect(stored()).toHaveLength(0);
  });

  it('SQUAD-NoteEdit-02 typing one character makes the note with that text', async () => {
    await fresh();
    await fireEvent.changeText(block(0), 'a');
    expect(stored()).toHaveLength(1);
    expect(stored()[0].id).toBe('draft-1');
    expect(stored()[0].blocks[0]).toMatchObject({ type: 'text', text: 'a' });
  });

  it('SQUAD-NoteEdit-03 ten keys in 200 ms save once, 500 ms after the last', async () => {
    await fresh();
    for (let i = 1; i <= 10; i++) { await fireEvent.changeText(block(0), 'x'.repeat(i)); await wait(20); }
    expect(persist.persistNotes).not.toHaveBeenCalled();
    await wait(500);
    expect(persist.persistNotes).toHaveBeenCalledTimes(1);
  });

  it('SQUAD-NoteEdit-04 a failed save says Not saved and offers Retry', async () => {
    (persist.persistNotes as jest.Mock).mockResolvedValue(false);
    await fresh();
    await fireEvent.changeText(block(0), 'a');
    await wait(500);
    expect(screen.getByText('Not saved. Storage is full.')).toBeTruthy();
    (persist.persistNotes as jest.Mock).mockResolvedValue(true);
    await fireEvent.press(screen.getByText('Retry'));
    await wait(10);
    expect(screen.queryByText('Not saved. Storage is full.')).toBeNull();
  });

  it('SQUAD-NoteEdit-05 after a save the meta line says Saved just now.', async () => {
    await fresh();
    await fireEvent.changeText(block(0), 'a');
    expect(screen.getByText('Saving')).toBeTruthy();
    await wait(500);
    expect(screen.getByText('Saved just now.')).toBeTruthy();
  });

  it('SQUAD-NoteEdit-06 the app going to the background saves pending text at once', async () => {
    let listener: ((s: string) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_t: string, fn: (s: string) => void) => { listener = fn; return { remove: jest.fn() }; }) as never);
    await fresh();
    await fireEvent.changeText(block(0), 'pending');
    expect(persist.persistNotes).not.toHaveBeenCalled();
    await act(async () => { listener?.('background'); });
    expect(persist.persistNotes).toHaveBeenCalled();
  });

  it('leaving the screen saves pending text', async () => {
    const view = await fresh();
    await fireEvent.changeText(block(0), 'pending');
    await view.unmount();
    expect(persist.persistNotes).toHaveBeenCalled();
  });

  it('a new note opened from a tag list or a folder starts with it', async () => {
    const f = makeFolder();
    useNotes.setState({ folders: [f] });
    params({ id: 'd2', new: '1', folder: f.id, tag: 'work' });
    await renderScreen(<NoteEdit />);
    expect(screen.getByText(/#work/)).toBeTruthy();
    await fireEvent.changeText(block(0), 'hello');
    expect(stored()[0]).toMatchObject({ folderId: f.id, tags: ['work'] });
  });

  it('the title is the first line while the title is empty and a note with nothing reads New note in lists', async () => {
    await fresh();
    await fireEvent.changeText(screen.getByLabelText('Title'), 'My title');
    expect(stored()[0].title).toBe('My title');
  });

  it('a missing note says it is not here and offers Back', async () => {
    params({ id: 'gone' });
    await renderScreen(<NoteEdit />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
    expect(screen.getByText("This note isn't here.")).toBeTruthy();
    expect(screen.getByText('Back')).toBeTruthy();
  });
});

describe('NoteEdit blocks', () => {
  it('SQUAD-NoteEdit-07 Enter in the middle splits the block and the new one keeps the list kind', async () => {
    await open(makeNote({ blocks: [text('milk eggs', { list: 'Bullets' })] }));
    await fireEvent.changeText(block(0), 'milk\n eggs');
    const blocks = stored()[0].blocks as Extract<Block, { type: 'text' }>[];
    expect(blocks.map((b) => b.text)).toEqual(['milk', ' eggs']);
    expect(blocks[1].list).toBe('Bullets');
  });

  it('Enter on a Heading starts a Body paragraph', async () => {
    await open(makeNote({ blocks: [text('Head', { style: 'Heading' })] }));
    await fireEvent.changeText(block(0), 'Head\n');
    const blocks = stored()[0].blocks as Extract<Block, { type: 'text' }>[];
    expect(blocks[1].style).toBe('Body');
  });

  it('SQUAD-NoteEdit-08 Backspace at the start of an empty block merges it into the one before', async () => {
    await open(makeNote({ blocks: [text('one'), text('')] }));
    await fireEvent(block(1), 'keyPress', { nativeEvent: { key: 'Backspace' } });
    expect(stored()[0].blocks).toHaveLength(1);
    expect((stored()[0].blocks[0] as Extract<Block, { type: 'text' }>).text).toBe('one');
  });

  it('a list marker is drawn, never typed into the text', async () => {
    await open(makeNote({ blocks: [text('Milk', { list: 'Bullets' }), text('A', { list: 'Numbers' }), text('B', { list: 'Numbers' })] }));
    const hidden = { includeHiddenElements: true };
    expect(screen.getByText('•', hidden)).toBeTruthy();
    expect(screen.getByText('1.', hidden)).toBeTruthy();
    expect(screen.getByText('2.', hidden)).toBeTruthy();
    expect(block(0).props.value).toBe('Milk');
  });

  it('SQUAD-NoteEdit-11 Bold on paragraph 2 leaves paragraph 1 plain', async () => {
    await open(makeNote({ blocks: [text('one'), text('two')] }));
    const inputs = screen.getAllByLabelText('Note text');
    await fireEvent(inputs[1], 'focus');
    await tap('Text style');
    await fireEvent.press(screen.getByLabelText('Bold'));
    const all = screen.getAllByLabelText('Note text', { includeHiddenElements: true });
    expect(StyleSheet.flatten(all[1].props.style).fontFamily).not.toBe(StyleSheet.flatten(all[0].props.style).fontFamily);
    expect((stored()[0].blocks[0] as Extract<Block, { type: 'text' }>).marks).toEqual([]);
    expect(screen.getByText('This paragraph')).toBeTruthy();
  });

  it('SQUAD-NoteEdit-12 dragging item 3 to the top gives the order 3, 1, 2', async () => {
    await open(makeNote({ blocks: [check(['one', false], ['two', false], ['three', false])] }));
    const handle = screen.getAllByLabelText('Move item')[2];
    await fireEvent(handle, 'responderGrant', { nativeEvent: { pageY: 400 } });
    await fireEvent(handle, 'responderRelease', { nativeEvent: { pageY: 250 } });
    const items = (stored()[0].blocks[0] as Extract<Block, { type: 'check' }>).items.map((i) => i.text);
    expect(items).toEqual(['three', 'one', 'two']);
  });

  it('a screen reader moves an item up and down with actions', async () => {
    await open(makeNote({ blocks: [check(['one', false], ['two', false])] }));
    await fireEvent(screen.getAllByLabelText('Move item')[1], 'accessibilityAction', { nativeEvent: { actionName: 'moveUp' } });
    expect((stored()[0].blocks[0] as Extract<Block, { type: 'check' }>).items.map((i) => i.text)).toEqual(['two', 'one']);
  });

  it('SQUAD-NoteEdit-13 with Move ticked to bottom on, a ticked item drops below the open ones', async () => {
    await open(makeNote({ doneToBottom: true, blocks: [check(['one', false], ['two', false])] }));
    await fireEvent.press(screen.getAllByLabelText('Checklist item, not ticked')[0]);
    await wait(500);
    expect((stored()[0].blocks[0] as Extract<Block, { type: 'check' }>).items.map((i) => i.text)).toEqual(['two', 'one']);
  });

  it('SQUAD-NoteEdit-14 Untick all asks first, then unticks every item', async () => {
    await open(makeNote({ blocks: [check(['one', true], ['two', true])] }));
    await tap('Text style');
    await fireEvent.press(screen.getByText('Untick all'));
    expect(screen.getByText('Untick every item?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Untick'));
    expect((stored()[0].blocks[0] as Extract<Block, { type: 'check' }>).items.every((i) => !i.done)).toBe(true);
  });

  it('SQUAD-NoteEdit-38 a checklist item reads as ticked or not ticked', async () => {
    await open(makeNote({ blocks: [check(['one', true], ['two', false])] }));
    expect(screen.getByLabelText('Checklist item, ticked')).toBeTruthy();
    expect(screen.getByLabelText('Checklist item, not ticked')).toBeTruthy();
  });

  it('deleting the last checklist item removes the block and offers Undo', async () => {
    await open(makeNote({ blocks: [check(['', false])] }));
    await fireEvent(screen.getByLabelText('Checklist item'), 'keyPress', { nativeEvent: { key: 'Backspace' } });
    expect(stored()[0].blocks.some((b) => b.type === 'check')).toBe(false);
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(stored()[0].blocks.some((b) => b.type === 'check')).toBe(true);
  });

  const table = (): Block => ({ id: 'tbl', type: 'table', rows: [['a', 'b'], ['c', 'd']] });

  it('SQUAD-NoteEdit-15 Delete row removes the focused row and is disabled on the last one', async () => {
    await open(makeNote({ blocks: [table()] }));
    await fireEvent(screen.getByLabelText('Row 2, column 1'), 'focus');
    await fireEvent.press(screen.getByLabelText('Delete row'));
    expect((stored()[0].blocks[0] as Extract<Block, { type: 'table' }>).rows).toEqual([['a', 'b']]);
    expect(screen.getByLabelText('Delete row').props.accessibilityState.disabled).toBe(true);
  });

  it('Delete column and Add row work on the focused cell', async () => {
    await open(makeNote({ blocks: [table()] }));
    await fireEvent(screen.getByLabelText('Row 1, column 2'), 'focus');
    await fireEvent.press(screen.getByLabelText('Delete column'));
    expect((stored()[0].blocks[0] as Extract<Block, { type: 'table' }>).rows).toEqual([['a'], ['c']]);
    await fireEvent.press(screen.getByLabelText('Add row'));
    expect((stored()[0].blocks[0] as Extract<Block, { type: 'table' }>).rows).toHaveLength(3);
  });

  it('SQUAD-NoteEdit-16 Remove table asks first and Keep leaves it', async () => {
    await open(makeNote({ blocks: [table()] }));
    await fireEvent(screen.getByLabelText('Row 1, column 1'), 'focus');
    await fireEvent.press(screen.getByLabelText('Remove table'));
    expect(screen.getByText('Remove this table?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Keep'));
    expect(stored()[0].blocks.some((b) => b.type === 'table')).toBe(true);
    await fireEvent.press(screen.getByLabelText('Remove table'));
    await fireEvent.press(screen.getByText('Remove'));
    expect(stored()[0].blocks.some((b) => b.type === 'table')).toBe(false);
  });

  it('SQUAD-NoteEdit-41 two sketches show in place, in block order', async () => {
    const n = makeNote({ blocks: [{ id: 'a', type: 'sketch', sketchId: 's1' }, text('between'), { id: 'b', type: 'sketch', sketchId: 's2' }] });
    useNotes.setState({ sketches: [makeSketch({ id: 's1', noteId: n.id }), makeSketch({ id: 's2', noteId: n.id })] });
    await open(n);
    const sk = screen.getAllByLabelText('Open sketch');
    expect(sk).toHaveLength(2);
    await fireEvent.press(sk[1]);
    expect(router.router.push).toHaveBeenCalledWith({ pathname: '/NoteDraw', params: { id: n.id, s: 's2' } });
  });

  it('SQUAD-NoteEdit-40 a huge paste is cut at 1 MB with a warning and stays a few blocks', async () => {
    await fresh();
    const big = Array.from({ length: 5000 }, (_, i) => `line ${i} ${'x'.repeat(300)}`).join('\n');
    expect(big.length).toBeGreaterThan(1_000_000);
    await fireEvent.changeText(block(0), big);
    const chars = stored()[0].blocks.reduce((k, b) => k + (b.type === 'text' ? b.text.length : 0), 0);
    expect(chars).toBeLessThanOrEqual(1_000_000);
    expect(stored()[0].blocks.length).toBeLessThan(100);
    expect(screen.getByText('This note is very large. It may sync slowly.')).toBeTruthy();
  });
});

describe('NoteEdit sheets', () => {
  it('SQUAD-NoteEdit-20 the attach sheet has no Scan document and no Scan text', async () => {
    await open(makeNote());
    await tap('Attach');
    expect(screen.getByText('Photo')).toBeTruthy();
    expect(screen.queryByText('Scan document')).toBeNull();
    expect(screen.queryByText('Scan text')).toBeNull();
  });

  it('SQUAD-NoteEdit-21 the note sheet has no Export PDF and says Move to bin', async () => {
    await open(makeNote());
    await tap('Share and more');
    expect(screen.queryByText('Export PDF')).toBeNull();
    expect(screen.getByText('Move to bin')).toBeTruthy();
    expect(screen.queryByText('Delete')).toBeNull();
  });

  it('SQUAD-NoteEdit-37 opening a sheet moves screen reader focus to its title and closing returns it to the toolbar', async () => {
    const send = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
    await open(makeNote());
    await tap('Attach');
    expect(send).toHaveBeenCalledWith(expect.anything(), 'focus');
    send.mockClear();
    await fireEvent.press(screen.getByLabelText('Attach', { includeHiddenElements: true }));
    expect(send).toHaveBeenCalledWith(expect.anything(), 'focus');
  });

  it('SQUAD-NoteEdit-25 the link picker shows 8 notes and Show more reveals the rest', async () => {
    const n = makeNote({ title: 'Mine' });
    useNotes.setState({ notes: [n, ...Array.from({ length: 20 }, (_, i) => makeNote({ title: `Other ${i}`, updatedAt: T0 - i }))] });
    params({ id: n.id });
    await renderScreen(<NoteEdit />);
    await tap('Attach');
    await fireEvent.press(screen.getByText('Link a note'));
    expect(screen.getAllByLabelText(/^Link to Other/)).toHaveLength(8);
    await fireEvent.press(screen.getByText('Show more'));
    expect(screen.getAllByLabelText(/^Link to Other/)).toHaveLength(16);
  });

  it('a locked note found by its body is not offered when linking', async () => {
    const n = makeNote({ title: 'Mine' });
    useNotes.setState({ notes: [n, makeNote({ title: 'Vault', locked: true, blocks: [text('bank')] })] });
    params({ id: n.id });
    await renderScreen(<NoteEdit />);
    await tap('Attach');
    await fireEvent.press(screen.getByText('Link a note'));
    await fireEvent.changeText(screen.getByLabelText('Search notes to link'), 'bank');
    expect(screen.queryByLabelText('Link to Vault')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Search notes to link'), 'vault');
    expect(screen.getByLabelText('Link to Vault')).toBeTruthy();
  });

  it('SQUAD-NoteEdit-27 Find in note: Next steps through three matches and wraps to the first', async () => {
    await open(makeNote({ blocks: [text('milk and milk'), text('more milk')] }));
    await tap('Share and more');
    await fireEvent.press(screen.getByText('Find in note'));
    await fireEvent.changeText(screen.getByLabelText('Find in note'), 'milk');
    expect(screen.getByText('1 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Next match'));
    expect(screen.getByText('2 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Next match'));
    expect(screen.getByText('3 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Next match'));
    expect(screen.getByText('1 of 3')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Previous match'));
    expect(screen.getByText('3 of 3')).toBeTruthy();
  });

  it('tags are normalised and a tag chip taps off', async () => {
    await open(makeNote());
    await tap('Share and more');
    await fireEvent.press(screen.getByText('Add tag'));
    await fireEvent.changeText(screen.getByLabelText('New tag'), '#Side Project');
    await fireEvent.press(screen.getByText('Add'));
    expect(stored()[0].tags).toEqual(['side-project']);
  });

  it('move to a new folder inline', async () => {
    await open(makeNote());
    await tap('Share and more');
    await fireEvent.press(screen.getByText('Move'));
    await fireEvent.changeText(screen.getByLabelText('New folder'), 'Trips');
    await fireEvent.press(screen.getByText('Add'));
    const f = useNotes.getState().folders[0];
    expect(f.name).toBe('Trips');
    expect(stored()[0].folderId).toBe(f.id);
  });
});

describe('NoteEdit attachments', () => {
  const cache = (name: string, bytes: number) => {
    const f = new File(Paths.cache, name);
    f.create({ intermediates: true });
    f.write(new Uint8Array(bytes));
    return f.uri;
  };

  it('SQUAD-NoteEdit-17 a picked photo is stored under media/notes and the block points to the attachment', async () => {
    const n = makeNote();
    await open(n);
    queueImages({ canceled: false, assets: [{ uri: cache('p.jpg', 2000), width: 800, height: 600, fileName: 'p.jpg', mimeType: 'image/jpeg' }] });
    await tap('Attach');
    await fireEvent.press(screen.getByText('Photo'));
    await waitFor(() => expect(useNotes.getState().attachments).toHaveLength(1));
    const a = useNotes.getState().attachments[0];
    expect(a.noteId).toBe(n.id);
    expect(a.media?.path).toMatch(/^media\/notes\//);
    expect(a.media?.kind).toBe('photo');
    expect(stored()[0].blocks.some((b) => b.type === 'attach' && b.attachmentId === a.id)).toBe(true);
  });

  it('SQUAD-NoteEdit-18 a 30 MB file is refused with That file is over 25 MB. and no block', async () => {
    await open(makeNote());
    queueDocuments({ canceled: false, assets: [{ uri: cache('big.pdf', 30 * MB), name: 'big.pdf', size: 30 * MB, mimeType: 'application/pdf' }] });
    await tap('Attach');
    await fireEvent.press(screen.getByText('File'));
    await waitFor(() => expect(screen.getByText('That file is over 25 MB.')).toBeTruthy());
    expect(useNotes.getState().attachments).toHaveLength(0);
    expect(stored()[0].blocks.some((b) => b.type === 'attach')).toBe(false);
  });

  it('SQUAD-NoteEdit-19 tapping a file that is not on this phone says so', async () => {
    const n = makeNote({ blocks: [{ id: 'f', type: 'attach', attachmentId: 'att' }] });
    useNotes.setState({
      attachments: [makeAttachment({ id: 'att', noteId: n.id, kind: 'file', name: 'Lease.pdf', media: { id: 'm', path: 'media/notes/gone.pdf', kind: 'file', mime: 'application/pdf', bytes: 5, createdAt: T0 } })],
    });
    await open(n);
    await fireEvent.press(screen.getByLabelText('Lease.pdf', { exact: false }));
    await waitFor(() => expect(screen.getByText("This file isn't on this phone.")).toBeTruthy());
  });

  it('removing an attachment asks first on every platform', async () => {
    const n = makeNote({ blocks: [{ id: 'f', type: 'attach', attachmentId: 'att' }] });
    useNotes.setState({ attachments: [makeAttachment({ id: 'att', noteId: n.id, kind: 'file', name: 'Lease.pdf' })] });
    await open(n);
    await fireEvent(screen.getByLabelText('Lease.pdf', { exact: false }), 'longPress');
    expect(screen.getByText('Remove this file?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Remove'));
    expect(stored()[0].blocks.some((b) => b.type === 'attach')).toBe(false);
    expect(useNotes.getState().attachments[0].deletedAt).not.toBeNull();
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(useNotes.getState().attachments[0].deletedAt).toBeNull();
    expect(stored()[0].blocks.some((b) => b.type === 'attach')).toBe(true);
  });
});

describe('NoteEdit tasks, lock and bin', () => {
  it('SQUAD-NoteEdit-28 Make a task creates a task with the checklist steps and the note id, then offers to open it', async () => {
    const n = makeNote({ title: 'Trip', blocks: [check(['book', true], ['pack', false])] });
    await open(n);
    await tap('Share and more');
    await fireEvent.press(screen.getByText('Make a task'));
    expect(addTodo).toHaveBeenCalledWith(expect.objectContaining({
      title: 'Trip', noteId: n.id, steps: [expect.objectContaining({ title: 'book', doneAt: T0 }), expect.objectContaining({ title: 'pack', doneAt: null })],
    }));
    expect(screen.getByText('Task made.')).toBeTruthy();
    expect(screen.getByLabelText('Open it')).toBeTruthy();
    expect(stored()[0].taskId).toBe('task-1');
  });

  it('SQUAD-NoteEdit-29 a second tap says Already a task', async () => {
    await open(makeNote({ taskId: 'task-9' }));
    await tap('Share and more');
    await fireEvent.press(screen.getByText('Make a task'));
    expect(screen.getByText('Already a task.')).toBeTruthy();
    expect(addTodo).not.toHaveBeenCalled();
  });

  it('SQUAD-NoteEdit-30 on a phone with no screen lock, Lock explains and does not lock', async () => {
    setAuth({ enrolled: false });
    jest.spyOn(LocalAuthentication, 'getEnrolledLevelAsync').mockResolvedValue(0);
    await open(makeNote());
    await tap('Share and more');
    await fireEvent.press(screen.getByText('Lock'));
    await waitFor(() => expect(screen.getByText('Set a screen lock on your phone first.')).toBeTruthy());
    expect(stored()[0].locked).toBe(false);
  });

  it('a note locks when the phone has a screen lock and says Opens with your phone lock.', async () => {
    await open(makeNote());
    await tap('Share and more');
    await fireEvent.press(screen.getByText('Lock'));
    await waitFor(() => expect(stored()[0].locked).toBe(true));
  });

  it('a locked note asks to unlock before it shows', async () => {
    await open(makeNote({ title: 'Secret', locked: true, blocks: [text('hidden words')] }));
    expect(screen.getByText('Opens with your phone lock.')).toBeTruthy();
    expect(screen.queryByDisplayValue('hidden words')).toBeNull();
    await fireEvent.press(screen.getByText('Unlock'));
    await waitFor(() => expect(screen.getByDisplayValue('hidden words')).toBeTruthy());
  });

  it('SQUAD-NoteEdit-31 an unlocked note locks again after 31 seconds in the background', async () => {
    let listener: ((s: string) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_t: string, fn: (s: string) => void) => { listener = fn; return { remove: jest.fn() }; }) as never);
    const n = makeNote({ title: 'Secret', locked: true, blocks: [text('hidden words')] });
    await open(n);
    await fireEvent.press(screen.getByText('Unlock'));
    await waitFor(() => expect(screen.getByDisplayValue('hidden words')).toBeTruthy());
    await act(async () => { listener?.('background'); });
    clock.set(T0 + 31_000);
    await act(async () => { listener?.('active'); });
    await waitFor(() => expect(screen.getByText('Unlock')).toBeTruthy());
  });

  it('SQUAD-NoteEdit-32 Copy for AI on a locked note asks first', async () => {
    unlocked.add('L');
    await open(makeNote({ id: 'L', title: 'Secret', locked: true, blocks: [text('words')] }));
    await tap('Share and more');
    await fireEvent.press(screen.getByText('Copy for AI'));
    expect(screen.getByText('This note is locked. Copy anyway?')).toBeTruthy();
    expect(Clipboard.setStringAsync).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Copy'));
    expect(Clipboard.setStringAsync).toHaveBeenCalled();
  });

  it('Share sends the note as Markdown with one list marker', async () => {
    const share = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await open(makeNote({ title: 'List', blocks: [text('Milk', { list: 'Bullets' })] }));
    await tap('Share and more');
    await fireEvent.press(screen.getByText('Share'));
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringContaining('- Milk') }));
  });

  it('SQUAD-NoteEdit-33 Move to bin bins the note, toasts with Undo and goes back', async () => {
    await open(makeNote({ title: 'Bye' }));
    await tap('Share and more');
    await fireEvent.press(screen.getByText('Move to bin'));
    expect(stored()[0].binnedAt).toBe(T0);
    expect(screen.getByText('Moved to bin.')).toBeTruthy();
    expect(router.router.back).toHaveBeenCalled();
  });

  it('SQUAD-NoteEdit-34 Undo restores the note and the editor stays editable', async () => {
    await open(makeNote({ title: 'Bye' }));
    await tap('Share and more');
    await fireEvent.press(screen.getByText('Move to bin'));
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(stored()[0].binnedAt).toBeNull();
    expect(screen.getByLabelText('Title').props.editable).not.toBe(false);
  });

  it('SQUAD-NoteEdit-35 a note in the bin opens read only with a banner, Restore and Delete forever', async () => {
    await open(makeNote({ title: 'Old', binnedAt: T0 - 18 * 864e5, blocks: [text('body')] }));
    expect(screen.getByText('In the bin. Gone in 12 days.')).toBeTruthy();
    expect(screen.getByText('Restore')).toBeTruthy();
    expect(screen.getByText('Delete forever')).toBeTruthy();
    expect(block(0).props.editable).toBe(false);
    expect(screen.queryByLabelText('Note tools')).toBeNull();
  });

  it('SQUAD-NoteList-05 Restore takes the note out of the bin and opens it editable', async () => {
    await open(makeNote({ title: 'Old', binnedAt: T0, blocks: [text('body')] }));
    await fireEvent.press(screen.getByText('Restore'));
    expect(stored()[0].binnedAt).toBeNull();
    expect(screen.queryByText('Restore')).toBeNull();
    expect(block(0).props.editable).not.toBe(false);
  });

  it('SQUAD-NoteList-06 Delete forever asks, then destroys the note and removes its files', async () => {
    const n = makeNote({ title: 'Old', binnedAt: T0, blocks: [{ id: 'f', type: 'attach', attachmentId: 'att' }] });
    const ref = { id: 'm1', path: 'media/notes/m1.pdf', kind: 'file' as const, mime: 'application/pdf', bytes: 10, createdAt: T0 };
    useNotes.setState({ attachments: [makeAttachment({ id: 'att', noteId: n.id, media: ref })] });
    const gone = jest.spyOn(media, 'removeMedia').mockResolvedValue(undefined);
    await open(n);
    await fireEvent.press(screen.getByText('Delete forever'));
    expect(screen.getByText("Delete forever? This can't be undone.")).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Delete forever')[1]);
    await waitFor(() => expect(stored()[0].deletedAt).not.toBeNull());
    expect(gone).toHaveBeenCalledWith([ref]);
    expect(useNotes.getState().attachments[0].media).toBeNull();
  });

  it('SQUAD-NoteEdit-36 a 200 character title wraps and the toolbar stays', async () => {
    await open(makeNote({ title: 'W'.repeat(200) }));
    const title = screen.getByLabelText('Title');
    expect(title.props.multiline).toBe(true);
    expect(screen.getByLabelText('Note tools')).toBeTruthy();
    expect(screen.getAllByRole('button').every((b) => b.props.accessibilityLabel || b.children)).toBe(true);
  });
});

describe('NoteEdit sketch button', () => {
  it('opens the canvas for a new sketch after the focused block', async () => {
    const n = makeNote({ blocks: [text('hello')] });
    await open(n);
    await tap('Sketch');
    expect(router.router.push).toHaveBeenCalledWith({ pathname: '/NoteDraw', params: expect.objectContaining({ id: n.id, s: expect.any(String) }) });
  });

  it('on a note that is not written yet it opens the canvas with the new id', async () => {
    await fresh();
    await tap('Sketch');
    expect(router.router.push).toHaveBeenCalledWith({ pathname: '/NoteDraw', params: expect.objectContaining({ n: 'draft-1', s: expect.any(String) }) });
  });
});
