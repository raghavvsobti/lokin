import { dayLine, markerIndex, rangeText, rangeWithLength, spanText } from '../timeline';
import { phases } from '../span';

const h = (id: string, name: string, time: number, end?: number) => ({ id, name, time, end });

describe('timeline text', () => {
  it('GRIND-Line-01 a range reads "7:00 to 8:00 am" and keeps both sides when am and pm differ', () => {
    expect(rangeText(h('a', 'Gym', 420, 480))).toBe('7:00 to 8:00 am');
    expect(rangeText(h('a', 'Office', 600, 1080))).toBe('10:00 am to 6:00 pm');
    expect(rangeWithLength(h('a', 'Gym', 420, 480))).toBe('7:00 to 8:00 am, 1 h');
  });
  it('GRIND-Line-02 a length reads in hours and minutes', () => {
    expect(spanText(25)).toBe('25 min');
    expect(spanText(60)).toBe('1 h');
    expect(spanText(130)).toBe('2 h 10 min');
  });
  it('GRIND-Line-03 the day line says now, next, missed or all done', () => {
    const list = [h('g', 'Gym', 420, 480), h('o', 'Office', 600, 1080), h('r', 'Read', 1290, 1320)];
    const at = (done: string[], min: number) => dayLine(list, phases(list, new Set(done), min), min, true);
    expect(at([], 620)).toBe('Now: Office until 6:00 pm');
    expect(at(['g'], 1100)).toBe('Next: Read at 9:30 pm, in 3 h 10 min');
    expect(at(['g', 'o'], 1330)).toBe('Nothing more today. 1 missed.');
    expect(at(['g', 'o', 'r'], 1330)).toBe('All done. Flame is lit.');
    expect(dayLine([], new Map(), 0, false)).toBe('Nothing planned today.');
  });
  it('GRIND-Line-04 the now marker sits before the first row that has not ended', () => {
    const list = [h('g', 'Gym', 420, 480), h('o', 'Office', 600, 1080)];
    expect(markerIndex(list, 300)).toBe(0);
    expect(markerIndex(list, 620)).toBe(1);
    expect(markerIndex(list, 1100)).toBe(2);
  });
});
