import { addStroke, commit, eraseWith, FULL, MAX_STROKES, maxDeviation, pointsOf, redo, simplify, startHistory, toPath, undo, type Pt } from '../draw';
import type { Stroke } from '../store';

const stroke = (d: string): Stroke => ({ d, color: '#1d1d1f', width: 5 });

describe('sketch geometry', () => {
  it('SQUAD-NoteDraw-04 an eraser path across stroke 2 removes it and keeps strokes 1 and 3', () => {
    const strokes = [stroke('M10 10L100 10'), stroke('M10 100L100 100'), stroke('M10 200L100 200')];
    const eraser: Pt[] = [{ x: 50, y: 80 }, { x: 50, y: 120 }];
    expect(eraseWith(strokes, eraser)).toEqual([strokes[0], strokes[2]]);
  });

  it('an eraser that touches nothing keeps every stroke', () => {
    const strokes = [stroke('M10 10L100 10')];
    expect(eraseWith(strokes, [{ x: 300, y: 300 }])).toEqual(strokes);
  });

  it('the eraser also finds relative curves from the sample sketch', () => {
    const balcony = stroke('M70 220c16-4 36-2 50 0l-8 48c-12 2-24 2-34 0zM94 216c-2-26-18-40-30-44');
    expect(pointsOf(balcony.d).length).toBeGreaterThan(8);
    expect(eraseWith([balcony], [{ x: 95, y: 218 }])).toEqual([]);
  });

  it('SQUAD-NoteDraw-06 a 2000 point path simplifies to under 200 points within 0.6 units', () => {
    const pts: Pt[] = Array.from({ length: 2000 }, (_, i) => ({ x: (i / 2000) * 340, y: 280 + 120 * Math.sin((i / 2000) * Math.PI * 6) }));
    const simple = simplify(pts);
    expect(simple.length).toBeLessThan(200);
    expect(maxDeviation(pts, simple)).toBeLessThan(0.6);
  });

  it('a straight stroke is one line and a tap is a dot', () => {
    expect(toPath([{ x: 1, y: 2 }, { x: 5, y: 6 }], true)).toBe('M1 2L5 6');
    expect(toPath([{ x: 1, y: 2 }])).toBe('M1 2L1.1 2');
  });

  it('SQUAD-NoteDraw-07 the 5001st stroke is refused', () => {
    const full = Array.from({ length: MAX_STROKES }, () => stroke('M0 0L1 1'));
    expect(addStroke(full, stroke('M0 0L2 2'))).toEqual({ ok: false, error: FULL });
    expect(addStroke(full.slice(1), stroke('M0 0L2 2')).ok).toBe(true);
  });

  it('SQUAD-NoteDraw-05 undo then redo steps through the strokes', () => {
    const [a, b, c] = ['M0 0L1 1', 'M1 1L2 2', 'M2 2L3 3'].map(stroke);
    let h = startHistory([]);
    h = commit(commit(commit(h, [a]), [a, b]), [a, b, c]);
    h = undo(h);
    expect(h.now).toHaveLength(2);
    h = redo(h);
    expect(h.now).toHaveLength(3);
    h = undo(h);
    h = commit(h, [a, b, a]);
    expect(h.future).toEqual([]);
  });

  it('history holds 100 steps', () => {
    let h = startHistory([]);
    for (let i = 0; i < 150; i++) h = commit(h, [stroke(`M0 0L${i} ${i}`)]);
    expect(h.past).toHaveLength(100);
  });
});
