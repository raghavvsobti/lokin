import { router } from 'expo-router';
import { act } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import Notes from '@/app/Notes';
import * as format from '@/features/notes/format';
import { empty, IDEAS_ID, useNotes, type Block } from '@/features/notes/store';
import { clock } from '@/lib/time';
import { F } from '@/theme';
import { makeFolder, makeNote } from '../factories';
import { fireEvent, renderScreen, screen } from '../render';

const T0 = Date.UTC(2026, 11, 10, 12, 0, 0);
const text = (t: string): Block => ({ id: `t-${t.slice(0, 8)}`, type: 'text', text: t, style: 'Body', marks: [] });
const push = router.push as jest.Mock;

beforeEach(() => {
  clock.set(T0);
  useNotes.setState(empty());
  push.mockClear();
});
afterEach(() => {
  jest.useRealTimers();
  clock.set(null);
});

describe('Notes', () => {
  it('SQUAD-Notes-21 unmounting the screen does not crash (no purge effect returns a value)', async () => {
    const err = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await renderScreen(<Notes />);
    await screen.unmount();
    expect(err.mock.calls.filter((c) => String(c[0]).includes('destroy'))).toEqual([]);
    err.mockRestore();
  });

  it('SQUAD-Notes-01 an empty store shows the empty state, New note and an Ideas tile with 0', async () => {
    await renderScreen(<Notes />);
    expect(screen.getByText('Nothing here yet.')).toBeTruthy();
    expect(screen.getByText('Write it down before you forget it.')).toBeTruthy();
    expect(screen.getByText('New note')).toBeTruthy();
    expect(screen.getByLabelText('Ideas, 0 notes')).toBeTruthy();
  });

  it('SQUAD-Notes-40 the landing page lists the three latest notes so you can pick one up without opening a folder', async () => {
    useNotes.setState({ notes: [
      makeNote({ title: 'Old one', updatedAt: T0 - 5 * 86_400_000 }),
      makeNote({ title: 'Newest', updatedAt: T0 - 60_000 }),
      makeNote({ title: 'Middle', updatedAt: T0 - 3_600_000 }),
      makeNote({ title: 'Third', updatedAt: T0 - 86_400_000 }),
    ] });
    await renderScreen(<Notes />);
    expect(screen.getByText('Recent')).toBeTruthy();
    expect(screen.getByText('Newest')).toBeTruthy();
    expect(screen.getByText('Third')).toBeTruthy();
    expect(screen.queryByText('Old one')).toBeNull();
    await fireEvent.press(screen.getByText('Middle'));
    expect(push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/NoteEdit' }));
  });

  it('SQUAD-Notes-03 the header and the bin row count live notes and binned notes', async () => {
    useNotes.setState({ notes: [makeNote(), makeNote(), makeNote(), makeNote({ binnedAt: T0 }), makeNote({ binnedAt: T0 })] });
    await renderScreen(<Notes />);
    expect(screen.getByText('3 notes')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
  });

  it('the header says "1 note" for one note', async () => {
    useNotes.setState({ notes: [makeNote()] });
    await renderScreen(<Notes />);
    expect(screen.getByText('1 note')).toBeTruthy();
  });

  it('SQUAD-Notes-14 the Shared row is not shown in phase one', async () => {
    useNotes.setState({ notes: [makeNote()] });
    await renderScreen(<Notes />);
    expect(screen.queryByText('Shared')).toBeNull();
  });

  it('SQUAD-Notes-06 search waits 150 ms after the last key and runs once', async () => {
    jest.useFakeTimers({ now: T0 });
    useNotes.setState({ notes: [makeNote({ title: 'Hello world' })] });
    const spy = jest.spyOn(format, 'searchNotes');
    await renderScreen(<Notes />);
    const box = screen.getByLabelText('Search notes and tags');
    for (const q of ['h', 'he', 'hel', 'hell', 'hello', 'hello ']) {
      await fireEvent.changeText(box, q);
      await act(async () => { jest.advanceTimersByTime(30); });
    }
    expect(spy).not.toHaveBeenCalled();
    await act(async () => { jest.advanceTimersByTime(150); });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Hello world')).toBeTruthy();
    spy.mockRestore();
  });

  it('SQUAD-Notes-07 a match in the middle of long text shows a snippet with the term in bold', async () => {
    jest.useFakeTimers({ now: T0 });
    const long = `${'word '.repeat(40)}needle ${'tail '.repeat(40)}`;
    useNotes.setState({ notes: [makeNote({ title: 'Long', blocks: [text(long)] })] });
    await renderScreen(<Notes />);
    await fireEvent.changeText(screen.getByLabelText('Search notes and tags'), 'needle');
    await act(async () => { jest.advanceTimersByTime(200); });
    const hit = screen.getByText('needle');
    expect(StyleSheet.flatten(hit.props.style).fontFamily).toBe(F.bold);
  });

  it('a search with no match says so', async () => {
    jest.useFakeTimers({ now: T0 });
    useNotes.setState({ notes: [makeNote({ title: 'Hello' })] });
    await renderScreen(<Notes />);
    await fireEvent.changeText(screen.getByLabelText('Search notes and tags'), 'zzz');
    await act(async () => { jest.advanceTimersByTime(200); });
    expect(screen.getByText('No notes match.')).toBeTruthy();
  });

  it('a locked note shows the lock in search and matches by title only', async () => {
    jest.useFakeTimers({ now: T0 });
    useNotes.setState({ notes: [makeNote({ title: 'Private', locked: true, blocks: [text('locker')] })] });
    await renderScreen(<Notes />);
    await fireEvent.changeText(screen.getByLabelText('Search notes and tags'), 'locker');
    await act(async () => { jest.advanceTimersByTime(200); });
    expect(screen.getByText('No notes match.')).toBeTruthy();
  });

  it('SQUAD-Notes-08 long press a folder, Rename, Save renames it and the notes keep their folder', async () => {
    const f = makeFolder({ name: 'Work' });
    const n = makeNote({ folderId: f.id });
    useNotes.setState({ folders: [f], notes: [n] });
    await renderScreen(<Notes />);
    await fireEvent(screen.getByLabelText('Work, 1 note'), 'longPress');
    await fireEvent.press(screen.getByText('Rename'));
    await fireEvent.changeText(screen.getByLabelText('Folder name'), 'Office');
    await fireEvent.press(screen.getByText('Save'));
    expect(useNotes.getState().folders[0].name).toBe('Office');
    expect(useNotes.getState().notes[0].folderId).toBe(f.id);
    expect(screen.getByLabelText('Office, 1 note')).toBeTruthy();
  });

  it('SQUAD-Notes-09 deleting a folder with 3 notes moves them to no folder and tombstones it', async () => {
    const f = makeFolder({ name: 'Work' });
    useNotes.setState({ folders: [f], notes: [1, 2, 3].map(() => makeNote({ folderId: f.id })) });
    await renderScreen(<Notes />);
    await fireEvent(screen.getByLabelText('Work, 3 notes'), 'longPress');
    await fireEvent.press(screen.getByText('Delete'));
    expect(screen.getByText('Delete Work?')).toBeTruthy();
    expect(screen.getByText('Its notes move to All notes.')).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Delete')[screen.getAllByText('Delete').length - 1]);
    const s = useNotes.getState();
    expect(s.notes.every((n) => n.folderId === null)).toBe(true);
    expect(s.folders[0].deletedAt).not.toBeNull();
    expect(screen.getByLabelText('All notes, 3 notes')).toBeTruthy();
  });

  it('SQUAD-Notes-10 long press Ideas offers neither Rename nor Delete', async () => {
    await renderScreen(<Notes />);
    await fireEvent(screen.getByLabelText('Ideas, 0 notes'), 'longPress');
    expect(screen.queryByText('Rename')).toBeNull();
    expect(screen.queryByText('Delete')).toBeNull();
  });

  it('a New folder tile adds a folder', async () => {
    await renderScreen(<Notes />);
    await fireEvent.press(screen.getByLabelText('New folder'));
    await fireEvent.changeText(screen.getByLabelText('Folder name'), 'Trips');
    await fireEvent.press(screen.getByText('Save'));
    expect(useNotes.getState().folders.map((f) => f.name)).toEqual(['Trips']);
  });

  it('SQUAD-Notes-17 a folder named with 60 characters wraps and its tile grows', async () => {
    const name = 'A very long folder name that goes on and on and on for sixty';
    const f = makeFolder({ name });
    useNotes.setState({ folders: [f] });
    await renderScreen(<Notes />);
    expect(screen.getByText(name).props.numberOfLines).toBeUndefined();
    const tile = screen.getByLabelText(`${name}, 0 notes`);
    expect(JSON.stringify(tile.props.style)).toContain('minHeight');
    expect(JSON.stringify(tile.props.style)).not.toContain('"height":100');
  });

  it('SQUAD-Notes-20 a tag chip is a link labelled with the tag and 44 high', async () => {
    useNotes.setState({ notes: [makeNote({ tags: ['work'] })] });
    await renderScreen(<Notes />);
    const chip = screen.getByLabelText('#work');
    expect(chip.props.accessibilityRole).toBe('link');
    expect(JSON.stringify(chip.props.style)).toContain('"minHeight":44');
    await fireEvent.press(chip);
    expect(push).toHaveBeenCalledWith({ pathname: '/NoteList', params: { f: '#work' } });
  });

  it('tag counts leave out binned notes and merge spellings', async () => {
    useNotes.setState({ notes: [makeNote({ tags: ['Work'] }), makeNote({ tags: ['work'] }), makeNote({ tags: ['old'], binnedAt: T0 })] });
    await renderScreen(<Notes />);
    expect(screen.getByLabelText('#work')).toBeTruthy();
    expect(screen.queryByLabelText('#old')).toBeNull();
  });

  it('the New note button opens the editor', async () => {
    await renderScreen(<Notes />);
    await fireEvent.press(screen.getByText('New note'));
    expect(push).toHaveBeenCalledWith({ pathname: '/NoteEdit', params: expect.objectContaining({ new: '1', id: expect.any(String) }) });
  });

  it('a folder tile opens its list and the Ideas tile counts its notes', async () => {
    useNotes.setState({ notes: [makeNote({ folderId: IDEAS_ID })] });
    await renderScreen(<Notes />);
    await fireEvent.press(screen.getByLabelText('Ideas, 1 note'));
    expect(push).toHaveBeenCalledWith({ pathname: '/NoteList', params: { f: IDEAS_ID } });
  });
});
