import { useTestClock } from '../../../../test/clock';
import { registry } from '@/lib/registry';
import { atMin } from '@/lib/time';
import { agoLine, avg7, quickSet, weekHasCups } from '../logic';
import { migrate3, type Cup, type CupSpec } from '../store';

const spec = (o: Partial<CupSpec> = {}): CupSpec => ({ drink: 'Latte', size: 'Medium', milk: 'None', sugar: 'None', where: 'Home', place: '', price: null, ...o });
let n = 0;
const cup = (o: Partial<Cup> = {}): Cup => ({ id: `c${++n}`, createdAt: 0, updatedAt: 0, deletedAt: null, ...spec(), at: 0, mg: 130, ...o });
const T = '2026-12-10';
const at = (day: string, h: number, m = 0) => atMin(day, h * 60 + m, 'UTC');
beforeEach(() => { registry.resetAll(); useTestClock('2026-12-10T10:00', 'UTC'); });

describe('sip fixes', () => {
  it('SIP-01 a large and a small latte get two different quick labels', () => {
    const cups = [...Array(3).fill(0).map(() => cup({ size: 'Large' })), ...Array(2).fill(0).map(() => cup({ size: 'Small' }))];
    const labels = quickSet(cups).map((q) => q.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(labels[0]).toBe('Latte, large');
    expect(labels[1]).toBe('Latte, small');
  });
  it('SIP-01 a medium combination keeps the plain label', () => {
    expect(quickSet([cup()]).map((q) => q.label)[0]).toBe('Latte');
  });
  it('SIP-02 a week with only today logged still has cups, and the average stays empty', () => {
    const cups = [cup({ at: at(T, 8) })];
    expect(weekHasCups(cups, T)).toBe(true);
    expect(avg7(cups, T)).toBeNull();
    expect(weekHasCups([], T)).toBe(false);
    expect(weekHasCups([cup({ at: at('2026-12-03', 8) })], T)).toBe(false);
  });
  it('SIP-07 the last cup line counts minutes, then hours, and skips deleted cups', () => {
    const now = at(T, 10);
    expect(agoLine([], T, now)).toBeNull();
    expect(agoLine([cup({ at: now - 20 * 60_000 })], T, now)).toBe('Last cup 20 min ago.');
    expect(agoLine([cup({ at: now - 125 * 60_000 })], T, now)).toBe('Last cup 2 h ago.');
    expect(agoLine([cup({ at: now - 30_000 })], T, now)).toBe('Last cup just now.');
    expect(agoLine([cup({ at: now - 20 * 60_000, deletedAt: 5 })], T, now)).toBeNull();
    expect(agoLine([cup({ at: at('2026-12-09', 22) })], T, now)).toBeNull();
  });
});

describe('sip tile names', () => {
  it('SIP-15 a logged medium Americano and a black tea keep the names Coffee and Tea', () => {
    const labels = quickSet([cup({ drink: 'Americano' }), cup({ drink: 'Black tea' })]).map((q) => q.label);
    expect(labels).toEqual(expect.arrayContaining(['Coffee', 'Tea']));
  });
  it('SIP-20 two cups that share an id: the first keeps it, the next gets a new one, nothing else changes', () => {
    const a = cup({ id: 'same', at: 1 });
    const b = cup({ id: 'same', at: 2, drink: 'Espresso' });
    const c = cup({ id: 'other', at: 3 });
    const out = migrate3({ cups: [a, b, c], usuals: [], limitMg: 300, lastCup: 900 }) as unknown as { cups: Cup[]; limitMg: number };
    expect(out.cups.map((x) => x.id)[0]).toBe('same');
    expect(out.cups[1].id).not.toBe('same');
    expect(out.cups[2].id).toBe('other');
    expect(new Set(out.cups.map((x) => x.id)).size).toBe(3);
    expect(out.cups[1]).toMatchObject({ drink: 'Espresso', at: 2 });
    expect(out.limitMg).toBe(300);
  });
  it('SIP-20 a store with no duplicate ids is left as it was', () => {
    const data = { cups: [cup({ id: 'x' }), cup({ id: 'y' })], usuals: [], limitMg: 400, lastCup: 900 };
    expect(migrate3(data as never)).toEqual(data);
  });
});
