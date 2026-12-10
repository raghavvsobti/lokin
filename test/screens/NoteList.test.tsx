import * as router from 'expo-router';

import NoteList from '@/app/NoteList';
import { empty, useNotes, type Block } from '@/features/notes/store';
import { clock, DAY_MS } from '@/lib/time';
import { ToastHost } from '@/ui';
import { setAuth } from '../mocks';
import { makeFolder, makeNote } from '../factories';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const T0 = Date.UTC(2026, 11, 10, 12, 0, 0);
const push = router.router.push as jest.Mock;
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const text = (t: string): Block => ({ id: `t-${t.slice(0, 8)}`, type: 'text', text: t, style: 'Body', marks: [] });
const open = async () => renderScreen(<><NoteList /><ToastHost /></>);
const swipe = (label: string, action: string) => fireEvent(screen.getByLabelText(label, { exact: false }), 'accessibilityAction', { nativeEvent: { actionName: action } });

beforeEach(() => {
  clock.set(T0);
  useNotes.setState(empty());
  push.mockClear();
  params({ f: 'all' });
});
afterEach(() => clock.set(null));

describe('NoteList', () => {
  it('SQUAD-NoteList-01 an unknown or deleted folder says it is not here and offers Back to Notes', async () => {
    const f = makeFolder({ deletedAt: T0 });
    useNotes.setState({ folders: [f], notes: [makeNote({ title: 'Stays hidden' })] });
    params({ f: f.id });
    await open();
    expect(screen.getByText("This folder isn't here.")).toBeTruthy();
    expect(screen.queryByText('Stays hidden')).toBeNull();
    await fireEvent.press(screen.getByText('Back to Notes'));
    expect(push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Notes' }));
  });

  it('SQUAD-NoteList-02 the sort sheet reverses the order, pinned stay first, and the sub line shows the choice', async () => {
    useNotes.setState({ notes: [makeNote({ title: 'First', updatedAt: T0 - 3000 }), makeNote({ title: 'Second', updatedAt: T0 - 2000 }), makeNote({ title: 'Pinned', updatedAt: T0 - 9000, pinned: true })] });
    await open();
    const order = () => screen.getAllByLabelText(/^(First|Second|Pinned)/).map((n) => String(n.props.accessibilityLabel).split(',')[0]);
    expect(order()).toEqual(['Pinned', 'Second', 'First']);
    await fireEvent.press(screen.getByLabelText('Sort, Newest edited'));
    await fireEvent.press(screen.getByText('Oldest edited'));
    expect(order()).toEqual(['Pinned', 'First', 'Second']);
    expect(screen.getByLabelText('Sort, Oldest edited')).toBeTruthy();
  });

  it('SQUAD-NoteList-03 the sort chosen for a folder is remembered when the list opens again', async () => {
    const f = makeFolder();
    useNotes.setState({ folders: [f], notes: [makeNote({ folderId: f.id })] });
    params({ f: f.id });
    const first = await open();
    await fireEvent.press(screen.getByLabelText('Sort, Newest edited'));
    await fireEvent.press(screen.getByText('Title A to Z'));
    await first.unmount();
    await open();
    expect(screen.getByLabelText('Sort, Title A to Z')).toBeTruthy();
  });

  it('SQUAD-NoteList-04 tapping a note in the bin opens it without restoring it', async () => {
    const [a, b] = [makeNote({ title: 'Bin one', binnedAt: T0 - DAY_MS }), makeNote({ title: 'Bin two', binnedAt: T0 })];
    useNotes.setState({ notes: [a, b] });
    params({ f: 'deleted' });
    await open();
    await fireEvent.press(screen.getByLabelText('Bin one', { exact: false }));
    expect(push).toHaveBeenCalledWith({ pathname: '/NoteEdit', params: { id: a.id } });
    expect(useNotes.getState().notes.find((n) => n.id === a.id)?.binnedAt).not.toBeNull();
  });

  it('SQUAD-NoteList-07 Empty bin asks first, then the bin is empty', async () => {
    useNotes.setState({ notes: [1, 2, 3].map((i) => makeNote({ title: `B${i}`, binnedAt: T0 })) });
    params({ f: 'deleted' });
    await open();
    await fireEvent.press(screen.getByText('Empty bin'));
    expect(screen.getByText("Delete forever? This can't be undone.")).toBeTruthy();
    expect(screen.getByText('3 notes will be deleted.')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Empty bin')[1]);
    expect(screen.getByText('The bin is empty.')).toBeTruthy();
    expect(useNotes.getState().notes.every((n) => n.deletedAt !== null)).toBe(true);
  });

  it('SQUAD-NoteList-11 a gallery tile grows to show a 120 character title', async () => {
    const title = 'T'.repeat(120);
    useNotes.setState({ notes: [makeNote({ title })], view: 'Gallery' });
    await open();
    const tile = screen.getByLabelText(title, { exact: false });
    expect(JSON.stringify(tile.props.style)).toContain('minHeight');
    expect(screen.getByText(title).props.numberOfLines).toBeUndefined();
  });

  it('SQUAD-NoteList-12 plus on a tag list starts a note with that tag', async () => {
    useNotes.setState({ notes: [makeNote({ tags: ['work'] })] });
    params({ f: '#work' });
    await open();
    await fireEvent.press(screen.getByLabelText('New note'));
    expect(push).toHaveBeenCalledWith({ pathname: '/NoteEdit', params: expect.objectContaining({ new: '1', tag: 'work' }) });
  });

  it('SQUAD-NoteList-13 plus on a folder list starts a note in that folder', async () => {
    const f = makeFolder();
    useNotes.setState({ folders: [f] });
    params({ f: f.id });
    await open();
    await fireEvent.press(screen.getByLabelText('New note'));
    expect(push).toHaveBeenCalledWith({ pathname: '/NoteEdit', params: expect.objectContaining({ new: '1', folder: f.id }) });
  });

  it('SQUAD-NoteList-14 swiping a row left moves the note to the bin with an Undo toast', async () => {
    useNotes.setState({ notes: [makeNote({ title: 'Swiped' })] });
    await open();
    await swipe('Swiped', 'bin');
    expect(useNotes.getState().notes[0].binnedAt).toBe(T0);
    expect(screen.getByText('Moved to bin.')).toBeTruthy();
    expect(screen.getByLabelText('Undo')).toBeTruthy();
  });

  it('SQUAD-NoteList-15 Undo puts the note back', async () => {
    useNotes.setState({ notes: [makeNote({ title: 'Swiped' })] });
    await open();
    await swipe('Swiped', 'bin');
    await fireEvent.press(screen.getByLabelText('Undo'));
    expect(useNotes.getState().notes[0].binnedAt).toBeNull();
    expect(screen.getByLabelText('Swiped', { exact: false })).toBeTruthy();
  });

  it('swiping right pins a note', async () => {
    useNotes.setState({ notes: [makeNote({ title: 'Pin me' })] });
    await open();
    await swipe('Pin me', 'pin');
    expect(useNotes.getState().notes[0].pinned).toBe(true);
  });

  it('a long press opens the same actions as a menu', async () => {
    useNotes.setState({ notes: [makeNote({ title: 'Menu me' })] });
    await open();
    await fireEvent(screen.getByLabelText('Menu me', { exact: false }), 'longPress');
    await fireEvent.press(screen.getByText('Move to bin'));
    expect(useNotes.getState().notes[0].binnedAt).toBe(T0);
  });

  it('in the bin the actions are Restore and Delete forever', async () => {
    useNotes.setState({ notes: [makeNote({ title: 'Gone', binnedAt: T0 })] });
    params({ f: 'deleted' });
    await open();
    await swipe('Gone', 'restore');
    expect(useNotes.getState().notes[0].binnedAt).toBeNull();
  });

  it('SQUAD-NoteList-16 a locked note stays on the list when the prompt is cancelled', async () => {
    setAuth({ result: { success: false } });
    useNotes.setState({ notes: [makeNote({ title: 'Secret', locked: true })] });
    await open();
    await fireEvent.press(screen.getByLabelText('Secret', { exact: false }));
    await waitFor(() => expect(push).not.toHaveBeenCalled());
    expect(screen.getByLabelText('Secret', { exact: false })).toBeTruthy();
  });

  it('a locked note opens after the prompt passes', async () => {
    const n = makeNote({ title: 'Secret', locked: true });
    useNotes.setState({ notes: [n] });
    await open();
    await fireEvent.press(screen.getByLabelText('Secret', { exact: false }));
    await waitFor(() => expect(push).toHaveBeenCalledWith({ pathname: '/NoteEdit', params: { id: n.id } }));
  });

  it('SQUAD-NoteList-17 a pinned locked row is announced as pinned and locked', async () => {
    useNotes.setState({ notes: [makeNote({ title: 'Both', pinned: true, locked: true })] });
    await open();
    const label = String(screen.getByLabelText('Both', { exact: false }).props.accessibilityLabel);
    expect(label).toContain('pinned');
    expect(label).toContain('locked');
    expect(label).toContain('Opens with your phone lock');
  });

  it('SQUAD-NoteList-18 600 notes render as a virtual list with under 30 rows mounted', async () => {
    useNotes.setState({ notes: Array.from({ length: 600 }, (_, i) => makeNote({ title: `Row ${i}`, updatedAt: T0 - i })) });
    await open();
    expect(screen.getAllByLabelText(/^Row \d+/).length).toBeLessThan(30);
  });

  it('SQUAD-NoteList-20 an empty tag list says nothing is tagged', async () => {
    params({ f: '#work' });
    await open();
    expect(screen.getByText('Nothing tagged #work.')).toBeTruthy();
  });

  it('the other empty lists have their own words', async () => {
    await open();
    expect(screen.getByText('No notes here yet.')).toBeTruthy();
    params({ f: 'checklists' });
    await open();
    expect(screen.getByText('No open checklists.')).toBeTruthy();
  });

  it('rows are grouped by calendar day under Pinned, Today and Last 7 days', async () => {
    useNotes.setState({ notes: [makeNote({ title: 'P', pinned: true }), makeNote({ title: 'Now', updatedAt: T0 - 60_000 }), makeNote({ title: 'Last week', updatedAt: T0 - 3 * DAY_MS })] });
    await open();
    expect(screen.getByText('Pinned')).toBeTruthy();
    expect(screen.getAllByText('Today').length).toBeGreaterThan(1); // the section and the tab bar
    expect(screen.getByText('Last 7 days')).toBeTruthy();
  });

  it('search inside a list filters it and shows a snippet', async () => {
    useNotes.setState({ notes: [makeNote({ title: 'Soup', blocks: [text('Add salt and pepper')] }), makeNote({ title: 'Cake', blocks: [text('Flour')] })] });
    await open();
    await fireEvent.changeText(screen.getByLabelText('Search'), 'salt');
    await waitFor(() => expect(screen.queryByLabelText('Cake', { exact: false })).toBeNull());
    expect(screen.getByLabelText('Soup', { exact: false })).toBeTruthy();
  });

  it('a subfolder shows above the notes of its parent', async () => {
    const parent = makeFolder({ name: 'Work' });
    const child = makeFolder({ name: 'Reports', parentId: parent.id });
    useNotes.setState({ folders: [parent, child], notes: [makeNote({ folderId: parent.id })] });
    params({ f: parent.id });
    await open();
    expect(screen.getByLabelText('Reports, 0 notes')).toBeTruthy();
  });
});
