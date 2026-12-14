import { endOf, linkOf, phases, spanOf } from '../span';

const h = (id: string, time: number, end?: number) => ({ id, time: time as never, ...(end === undefined ? {} : { end: end as never }) });

describe('habit span', () => {
  it('GRIND-Span-01 a habit ends when it says, or 30 minutes after it starts', () => {
    expect(endOf(h('a', 420, 480))).toBe(480);
    expect(endOf(h('a', 420))).toBe(450);
    expect(endOf(h('a', 420, 400))).toBe(421);
    expect(endOf(h('a', 1430))).toBe(1439);
    expect(spanOf(h('a', 420, 480))).toBe(60);
  });

  it('GRIND-Span-02 the day line: done, missed, now, next, later', () => {
    const list = [h('wake', 360, 375), h('gym', 420, 480), h('office', 600, 1080), h('read', 1290, 1320), h('sleep', 1380)];
    const p = phases(list, new Set(['wake']), 620);
    expect(Object.fromEntries(p)).toEqual({ wake: 'done', gym: 'missed', office: 'now', read: 'next', sleep: 'later' });
  });

  it('GRIND-Link-01 the name decides the link until the person does', () => {
    expect(linkOf({ name: 'Meditation' })).toBe('zen');
    expect(linkOf({ name: 'Morning zen' })).toBe('zen');
    expect(linkOf({ name: 'Gym' })).toBe('gym');
    expect(linkOf({ name: 'Read' })).toBeNull();
    expect(linkOf({ name: 'Gym', link: null })).toBeNull();
    expect(linkOf({ name: 'Read', link: 'zen' })).toBe('zen');
  });
});
