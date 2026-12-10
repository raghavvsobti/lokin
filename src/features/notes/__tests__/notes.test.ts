import { stat } from '@/lib/stats';
import { clock, DAY_MS } from '@/lib/time';
import { makeAttachment, makeNote, makeSketch } from '../../../../test/factories';
import { useTestClock } from '../../../../test/clock';
import '../selectors';
import { destroyNote, emptyBin, purgeBin } from '../actions';
import { matches, normTag, searchNotes, sectionOf, snippet, sortNotes, subOf, titleOf, toMarkdown } from '../format';
import { empty, foldersOf, fromV1, IDEAS_ID, seed, useNotes, type Block, type Note } from '../store';

const T0 = Date.UTC(2026, 11, 10, 12, 0, 0);
const text = (t: string, extra: Partial<Extract<Block, { type: 'text' }>> = {}): Block => ({ id: `t-${t}`, type: 'text', text: t, style: 'Body', marks: [], ...extra });

beforeEach(() => {
  clock.set(T0);
  useNotes.setState(empty());
});
afterEach(() => clock.set(null));

describe('notes store', () => {
  it('SQUAD-Notes-02 a fresh install has no notes and one folder, Ideas', () => {
    const s = useNotes.getState();
    expect(s.notes).toHaveLength(0);
    expect(foldersOf(s).map((f) => f.name)).toEqual(['Ideas']);
    expect(foldersOf(s)[0]).toMatchObject({ id: IDEAS_ID, system: 'ideas' });
  });

  it('seed holds the artboard notes: 28 in folders and 3 in the bin', () => {
    const s = seed(T0);
    expect(s.notes.filter((n) => !n.binnedAt)).toHaveLength(28);
    expect(s.notes.filter((n) => n.binnedAt)).toHaveLength(3);
    expect(s.notes.every((n) => n.id.startsWith('seed:notes:'))).toBe(true);
    expect(s.folders.map((f) => f.name)).toEqual(['Gym', 'Home']);
    expect(s.sketches).toHaveLength(1);
    expect(s.notes.some((n) => n.title === 'Dal makhani')).toBe(true);
  });

  it('SQUAD-Notes-18 the live count follows adding and binning a note', () => {
    expect(stat('notes.liveCount')).toBe(0);
    const id = useNotes.getState().add({ title: 'One' });
    expect(stat('notes.liveCount')).toBe(1);
    useNotes.getState().bin(id);
    expect(stat('notes.liveCount')).toBe(0);
    expect(stat('notes.binnedCount')).toBe(1);
    useNotes.getState().unbin(id);
    expect(stat('notes.liveCount')).toBe(1);
  });

  it('notes.folderCount and notes.openChecklists count live notes only', () => {
    const s = useNotes.getState();
    s.add({ title: 'A', folderId: IDEAS_ID, blocks: [{ id: 'c', type: 'check', items: [{ id: 'i', text: 'x', done: false }] }] });
    const b = s.add({ title: 'B', folderId: IDEAS_ID });
    s.bin(b);
    expect(stat('notes.folderCount', IDEAS_ID)).toBe(1);
    expect(stat('notes.openChecklists')).toBe(1);
  });

  it('deleting a folder moves its notes to no folder and tombstones the folder', () => {
    const s = useNotes.getState();
    const f = s.addFolder('Work');
    const ids = [1, 2, 3].map((i) => s.add({ title: `n${i}`, folderId: f }));
    s.deleteFolder(f);
    const after = useNotes.getState();
    expect(after.notes.filter((n) => ids.includes(n.id)).every((n) => n.folderId === null)).toBe(true);
    expect(after.folders.find((x) => x.id === f)?.deletedAt).toBe(T0);
    expect(foldersOf(after).map((x) => x.id)).toEqual([IDEAS_ID]);
  });

  it('Ideas cannot be deleted', () => {
    useNotes.getState().deleteFolder(IDEAS_ID);
    expect(foldersOf(useNotes.getState())).toHaveLength(1);
  });

  it('SQUAD-NoteList-08 restoring a note whose folder was deleted leaves it with no folder', () => {
    const s = useNotes.getState();
    const f = s.addFolder('Gone');
    const id = s.add({ title: 'n', folderId: f });
    s.bin(id);
    s.deleteFolder(f);
    s.unbin(id);
    expect(useNotes.getState().notes[0]).toMatchObject({ folderId: null, binnedAt: null });
  });

  it('binning clears the pin', () => {
    const id = useNotes.getState().add({ title: 'p', pinned: true });
    useNotes.getState().bin(id);
    expect(useNotes.getState().notes[0].pinned).toBe(false);
  });
});

describe('purge', () => {
  it('SQUAD-Notes-12 a note binned 31 days ago is removed with its attachments and sketch', () => {
    const n = makeNote({ binnedAt: T0 - 31 * DAY_MS, title: 'old' });
    useNotes.setState({
      notes: [n], attachments: [makeAttachment({ noteId: n.id })], sketches: [makeSketch({ noteId: n.id, strokes: [{ d: 'M0 0', color: '#000', width: 5 }] })],
    });
    expect(purgeBin(T0)).toBe(1);
    const s = useNotes.getState();
    expect(s.notes[0]).toMatchObject({ deletedAt: T0, title: '', blocks: [] });
    expect(s.attachments[0].deletedAt).toBe(T0);
    expect(s.sketches[0]).toMatchObject({ deletedAt: T0, strokes: [] });
    expect(stat('notes.binnedCount')).toBe(0);
  });

  it('SQUAD-Notes-13 a note binned 29 days ago is kept', () => {
    useNotes.setState({ notes: [makeNote({ binnedAt: T0 - 29 * DAY_MS })] });
    expect(purgeBin(T0)).toBe(0);
    expect(useNotes.getState().notes[0].deletedAt).toBeNull();
  });

  it('tombstones older than 30 days are dropped for good', () => {
    useNotes.setState({ notes: [makeNote({ deletedAt: T0 - 31 * DAY_MS }), makeNote({ deletedAt: T0 - 5 * DAY_MS })] });
    purgeBin(T0);
    expect(useNotes.getState().notes).toHaveLength(1);
  });

  it('destroyNote and emptyBin tombstone the notes', async () => {
    const a = makeNote({ binnedAt: T0 });
    const b = makeNote({ binnedAt: T0 });
    const c = makeNote();
    useNotes.setState({ notes: [a, b, c] });
    await destroyNote(a.id);
    expect(emptyBin()).toBe(1);
    expect(stat('notes.liveCount')).toBe(1);
    expect(stat('notes.binnedCount')).toBe(0);
  });
});

describe('search', () => {
  const note = (title: string, t: string, extra: Partial<Note> = {}) => makeNote({ title, blocks: [text(t)], ...extra });

  it('SQUAD-Notes-04 matches part of a word in the title', () => {
    expect(matches(note('Dal makhani', ''), 'makh')).toBe(true);
  });

  it('SQUAD-Notes-05 a locked note matches by title only', () => {
    const n = note('Private', 'Bank locker number', { locked: true });
    expect(matches(n, 'locker')).toBe(false);
    expect(matches(n, 'priv')).toBe(true);
  });

  it('SQUAD-NoteEdit-26 a locked note is not found by its body when linking', () => {
    expect(matches(note('Secret', 'bank', { locked: true }), 'bank')).toBe(false);
  });

  it('SQUAD-NoteDraw-08 a note with a sketch and no text does not match "sketch"', () => {
    expect(matches(makeNote({ title: '', blocks: [{ id: 's', type: 'sketch', sketchId: 'k' }] }), 'sketch')).toBe(false);
  });

  it('SQUAD-Notes-07 a match in the middle of long text becomes a snippet with the term split out', () => {
    const long = `${'word '.repeat(40)}needle ${'tail '.repeat(40)}`;
    const s = snippet(note('t', long), 'needle');
    expect(s?.hit).toBe('needle');
    expect(s && s.before.length + s.hit.length + s.after.length).toBeLessThanOrEqual(64);
    expect(s?.before.startsWith('…')).toBe(true);
    expect(s?.after.endsWith('…')).toBe(true);
  });

  it('SQUAD-Notes-15 searching 5000 notes with a warm cache takes under 100 ms', () => {
    const notes = Array.from({ length: 5000 }, (_, i) => note(`Note ${i}`, `body text number ${i} with some words in it`));
    expect(searchNotes(notes, [], 'zzz')).toHaveLength(0);
    const t0 = performance.now();
    expect(searchNotes(notes, [], 'zzz')).toHaveLength(0);
    expect(performance.now() - t0).toBeLessThan(100);
  });

  it('file names count in a search', () => {
    const n = makeNote({ title: 'Trip', blocks: [] });
    const a = makeAttachment({ noteId: n.id, name: 'Hotel booking' });
    expect(searchNotes([n], [a], 'hotel')).toHaveLength(1);
  });

  it('SQUAD-Notes-11 tags normalise to lower case with no hash or spaces', () => {
    expect(['Work', ' work ', '#work', '##Work'].map(normTag)).toEqual(['work', 'work', 'work', 'work']);
    expect(normTag('Side project')).toBe('side-project');
    expect(normTag('x'.repeat(40))).toHaveLength(30);
  });
});

describe('lists', () => {
  it('SQUAD-NoteList-02 sorting oldest first reverses the order and keeps pinned on top', () => {
    const [a, b, c] = [1, 2, 3].map((i) => makeNote({ title: `n${i}`, updatedAt: T0 + i * 1000, pinned: i === 2 }));
    expect(sortNotes([a, b, c], 'edited').map((n) => n.title)).toEqual(['n2', 'n3', 'n1']);
    expect(sortNotes([a, b, c], 'oldest').map((n) => n.title)).toEqual(['n2', 'n1', 'n3']);
    expect(sortNotes([a, b, c], 'title').map((n) => n.title)).toEqual(['n2', 'n1', 'n3']);
  });

  it('two notes edited in the same millisecond keep a stable order by id', () => {
    const [a, b] = [makeNote({ id: 'b', updatedAt: T0 }), makeNote({ id: 'a', updatedAt: T0 })];
    expect(sortNotes([a, b], 'edited').map((n) => n.id)).toEqual(['a', 'b']);
  });

  it('SQUAD-NoteList-03 the sort chosen for a list is remembered', () => {
    useNotes.getState().setSort('folder', 'title');
    expect(useNotes.getState().sorts.folder).toBe('title');
  });

  it('SQUAD-NoteList-09 a note edited 7 calendar days ago is in Last 7 days across a daylight saving change', () => {
    const at = useTestClock('2026-11-01T02:30', 'America/New_York');
    const edited = useTestClock('2026-10-25T01:00', 'America/New_York');
    jest.useRealTimers();
    clock.set(at);
    expect(sectionOf(edited, at, 'America/New_York')).toBe('Last 7 days');
  });

  it('SQUAD-NoteList-10 a note edited 8 calendar days ago is in Last 30 days', () => {
    const at = useTestClock('2026-11-01T02:30', 'America/New_York');
    const edited = useTestClock('2026-10-24T23:00', 'America/New_York');
    jest.useRealTimers();
    clock.set(at);
    expect(sectionOf(edited, at, 'America/New_York')).toBe('Last 30 days');
  });

  it('sections by day, month of this year, then year', () => {
    const at = Date.UTC(2026, 11, 10, 12);
    expect(sectionOf(at - 60_000, at, 'UTC')).toBe('Today');
    expect(sectionOf(at - 40 * DAY_MS, at, 'UTC')).toBe('October');
    expect(sectionOf(Date.UTC(2025, 5, 1), at, 'UTC')).toBe('2025');
  });

  it('a note with no title or text reads New note', () => {
    expect(titleOf(makeNote({ title: '', blocks: [text('')] }))).toBe('New note');
    expect(subOf(makeNote({ locked: true }))).toBe('Opens with your phone lock');
  });
});

describe('markdown', () => {
  it('SQUAD-NoteEdit-09 a bullet paragraph exports one marker', () => {
    const n = makeNote({ title: 'T', blocks: [text('Milk', { list: 'Bullets' })] });
    expect(toMarkdown(n)).toContain('- Milk');
    expect(toMarkdown(n)).not.toContain('- - ');
    expect(toMarkdown(n)).not.toContain('•');
  });

  it('SQUAD-NoteEdit-10 numbered paragraphs count 1, 2 and restart after a break', () => {
    const n = makeNote({ title: 'T', blocks: [text('A', { list: 'Numbers' }), text('B', { list: 'Numbers' }), text('x'), text('C', { list: 'Numbers' })] });
    const md = toMarkdown(n);
    expect(md).toContain('1. A\n\n2. B');
    expect(md).toContain('1. C');
  });
});

describe('v1 conversion', () => {
  it('SQUAD-Notes-22 a v1 note with a sketch, a file and a deleted flag becomes a v2 note with records', () => {
    const v1 = {
      notes: [{
        id: 'mine', title: 'Mine', folder: 'gym', tags: ['x'], pinned: true, locked: false, shared: true, createdAt: 5, updatedAt: 6, deletedAt: T0 - DAY_MS,
        blocks: [{ id: 'f1', type: 'file', name: 'a.pdf', uri: 'file:///cache/a.pdf', info: '1 KB' }],
        sketch: [{ d: 'M0 0L5 5', color: '#000', width: 4 }],
      }],
      folders: [], view: 'List' as const,
    };
    const out = fromV1(v1 as never, T0, { allFolders: [{ id: 'gym', name: 'Gym', color: 'pink' }] as never });
    expect(out.notes).toHaveLength(1);
    expect(out.notes[0]).toMatchObject({ id: 'mine', pinned: true, binnedAt: T0 - DAY_MS });
    expect(out.notes[0].blocks.map((b) => b.type)).toEqual(expect.arrayContaining(['attach', 'sketch']));
    expect(out.attachments[0]).toMatchObject({ noteId: 'mine', kind: 'file', name: 'a.pdf', legacyUri: 'file:///cache/a.pdf' });
    expect(out.sketches[0].strokes).toHaveLength(1);
    expect(out.folders.map((f) => f.name)).toEqual(['Gym']);
    expect(out.notes[0].folderId).toBe(out.folders[0].id);
  });

  it('notes: a v1 file block with no file behind it creates no attachment, the rest of the note is kept', () => {
    const v1 = {
      notes: [{
        id: 'mine', title: 'Trip', folder: null, tags: [], pinned: false, locked: false, shared: false, createdAt: 5, updatedAt: 6,
        blocks: [
          { id: 't1', type: 'text', text: 'Pack', style: 'Body', marks: [] },
          { id: 'f0', type: 'file', name: 'Hotel booking, scanned', uri: '', info: '2 pages' },
          { id: 'i1', type: 'image', uri: 'file:///cache/p.jpg', caption: 'Beach' },
        ],
      }],
      folders: [], view: 'List' as const,
    };
    const out = fromV1(v1 as never, T0);
    expect(out.attachments.map((a) => a.name)).toEqual(['Beach']);
    expect(out.notes[0].blocks.map((b) => b.type)).toEqual(['text', 'attach']);
    expect(out.notes[0].id).toBe('mine');
    // Sample data keeps its placeholder so demo looks like the artboard.
    expect(fromV1(v1 as never, T0, { sample: true }).attachments).toHaveLength(2);
  });
});
