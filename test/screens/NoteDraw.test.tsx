import * as router from 'expo-router';
import { act } from '@testing-library/react-native';

import NoteDraw from '@/app/NoteDraw';
import { empty, useNotes, type Stroke } from '@/features/notes/store';
import { clock } from '@/lib/time';
import { ToastHost } from '@/ui';
import { makeNote, makeSketch } from '../factories';
import { fireEvent, renderScreen, screen } from '../render';

const T0 = Date.UTC(2026, 11, 10, 12, 0, 0);
const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const stroke = (n: number): Stroke => ({ d: `M${n} 0L${n} 50`, color: '#1d1d1f', width: 5 });

/** Press, drag through the points and lift on the canvas. */
async function draw(pts: [number, number][]) {
  const canvas = screen.getByLabelText('Drawing canvas');
  const at = ([x, y]: [number, number]) => ({ nativeEvent: { locationX: x, locationY: y } });
  await fireEvent(canvas, 'responderGrant', at(pts[0]));
  for (const p of pts.slice(1)) await fireEvent(canvas, 'responderMove', at(p));
  await fireEvent(canvas, 'responderRelease', at(pts[pts.length - 1]));
}
const line = (x: number): [number, number][] => [[x, 10], [x, 60], [x, 120]];
const wait = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });

beforeEach(() => {
  jest.useFakeTimers({ now: T0 });
  clock.set(T0);
  useNotes.setState(empty());
  params({});
});
afterEach(() => {
  jest.useRealTimers();
  clock.set(null);
});

describe('NoteDraw', () => {
  it('SQUAD-NoteDraw-01 leaving without drawing leaves no note and no sketch', async () => {
    const view = await renderScreen(<NoteDraw />);
    await view.unmount();
    expect(useNotes.getState().notes).toHaveLength(0);
    expect(useNotes.getState().sketches).toHaveLength(0);
  });

  it('SQUAD-NoteDraw-02 the first stroke makes a note called Sketch with one sketch record and a sketch block', async () => {
    await renderScreen(<NoteDraw />);
    await draw(line(40));
    const s = useNotes.getState();
    expect(s.notes).toHaveLength(1);
    expect(s.notes[0].title).toBe('Sketch');
    expect(s.sketches).toHaveLength(1);
    expect(s.sketches[0].strokes).toHaveLength(1);
    expect(s.notes[0].blocks).toEqual([expect.objectContaining({ type: 'sketch', sketchId: s.sketches[0].id })]);
  });

  it('SQUAD-NoteDraw-03 a later stroke persists after 500 ms and the notes list is not rewritten', async () => {
    await renderScreen(<NoteDraw />);
    await draw(line(40));
    const notes = useNotes.getState().notes;
    await draw(line(80));
    expect(useNotes.getState().sketches[0].strokes).toHaveLength(1);
    await wait(500);
    expect(useNotes.getState().sketches[0].strokes).toHaveLength(2);
    expect(useNotes.getState().notes).toBe(notes);
  });

  it('leaving flushes strokes that were not saved yet', async () => {
    const view = await renderScreen(<NoteDraw />);
    await draw(line(40));
    await draw(line(80));
    await view.unmount();
    expect(useNotes.getState().sketches[0].strokes).toHaveLength(2);
  });

  it('SQUAD-NoteDraw-05 Undo then Redo steps back and forward through the strokes', async () => {
    await renderScreen(<NoteDraw />);
    for (const x of [40, 80, 120]) await draw(line(x));
    const count = () => useNotes.getState().sketches[0].strokes.length;
    await fireEvent.press(screen.getByText('Undo'));
    await wait(500);
    expect(count()).toBe(2);
    await fireEvent.press(screen.getByText('Redo'));
    await wait(500);
    expect(count()).toBe(3);
  });

  it('SQUAD-NoteDraw-09 the ruler draws one straight stroke between press and release', async () => {
    await renderScreen(<NoteDraw />);
    await fireEvent.press(screen.getByText('Ruler'));
    await draw([[20, 20], [60, 50], [100, 30], [200, 100]]);
    const d = useNotes.getState().sketches[0].strokes[0].d;
    expect(d).toBe('M20 20L200 100');
  });

  it('the eraser removes the stroke it crosses, not the others', async () => {
    const n = makeNote({ title: 'Page', blocks: [{ id: 'k', type: 'sketch', sketchId: 'sk' }] });
    useNotes.setState({ notes: [n], sketches: [makeSketch({ id: 'sk', noteId: n.id, strokes: [stroke(40), stroke(140), stroke(240)] })] });
    params({ id: n.id, s: 'sk' });
    await renderScreen(<NoteDraw />);
    await fireEvent.press(screen.getByText('Eraser'));
    await draw([[100, 20], [180, 30]]);
    await wait(500);
    expect(useNotes.getState().sketches[0].strokes.map((s) => s.d)).toEqual([stroke(40).d, stroke(240).d]);
  });

  it('SQUAD-NoteDraw-10 with two sketches in a note, opening the second edits only the second', async () => {
    const n = makeNote({ title: 'Page', blocks: [{ id: 'a', type: 'sketch', sketchId: 's1' }, { id: 'b', type: 'sketch', sketchId: 's2' }] });
    useNotes.setState({ notes: [n], sketches: [makeSketch({ id: 's1', noteId: n.id, strokes: [stroke(10)] }), makeSketch({ id: 's2', noteId: n.id, strokes: [stroke(20)] })] });
    params({ id: n.id, s: 's2' });
    await renderScreen(<NoteDraw />);
    await draw(line(90));
    await wait(500);
    const [first, second] = useNotes.getState().sketches;
    expect(first.strokes).toHaveLength(1);
    expect(second.strokes).toHaveLength(2);
    expect(useNotes.getState().notes[0].blocks).toHaveLength(2);
  });

  it('SQUAD-NoteDraw-11 on an empty sketch Undo is disabled and says so', async () => {
    await renderScreen(<NoteDraw />);
    expect(screen.getByRole('button', { name: 'Undo', disabled: true })).toBeTruthy();
    expect(screen.queryByText('Redo')).toBeNull();
  });

  it('a sketch added to an existing note puts the block after the one it was opened from', async () => {
    const n = makeNote({ title: 'Page', blocks: [{ id: 't1', type: 'text', text: 'one', style: 'Body', marks: [] }, { id: 't2', type: 'text', text: 'two', style: 'Body', marks: [] }] });
    useNotes.setState({ notes: [n] });
    params({ id: n.id, s: 'fresh', after: 't1' });
    await renderScreen(<NoteDraw />);
    await draw(line(40));
    expect(useNotes.getState().notes[0].blocks.map((b) => b.id === 't1' || b.id === 't2' ? b.id : b.type)).toEqual(['t1', 'sketch', 't2']);
    expect(useNotes.getState().notes[0].title).toBe('Page');
  });

  it('the title is the note title and tapping it renames the note', async () => {
    const n = makeNote({ title: 'My page', blocks: [{ id: 'k', type: 'sketch', sketchId: 'sk' }] });
    useNotes.setState({ notes: [n], sketches: [makeSketch({ id: 'sk', noteId: n.id, strokes: [stroke(40)] })] });
    params({ id: n.id, s: 'sk' });
    await renderScreen(<NoteDraw />);
    await fireEvent.press(screen.getByLabelText('Rename, My page'));
    await fireEvent.changeText(screen.getByLabelText('Title'), 'Garden');
    await fireEvent.press(screen.getByText('Save'));
    expect(useNotes.getState().notes[0].title).toBe('Garden');
  });

  it('SQUAD-NoteDraw-15 a sketch at the stroke cap says it is full and keeps the strokes', async () => {
    const n = makeNote({ title: 'Page', blocks: [{ id: 'k', type: 'sketch', sketchId: 'sk' }] });
    useNotes.setState({ notes: [n], sketches: [makeSketch({ id: 'sk', noteId: n.id, strokes: Array.from({ length: 5000 }, (_, i) => stroke(i % 300)) })] });
    params({ id: n.id, s: 'sk' });
    await renderScreen(<><NoteDraw /><ToastHost /></>);
    await draw(line(40));
    expect(screen.getByText('This sketch is full.')).toBeTruthy();
    expect(useNotes.getState().sketches[0].strokes).toHaveLength(5000);
  }, 90000);

  it('a note that is not there says so', async () => {
    params({ id: 'missing' });
    await renderScreen(<NoteDraw />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
    expect(screen.getByText('Back')).toBeTruthy();
  });

  it('the canvas and tools are labelled for a screen reader', async () => {
    await renderScreen(<NoteDraw />);
    expect(screen.getByLabelText('Drawing canvas')).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
  });
});
