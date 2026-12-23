import { PAID_THEMES } from '@/theme/paid';
import { THEMES } from '@/theme/themes';

import { contrast, focusOf, skyLook, skySlots, slotAt } from '../skyTop';

const PARTS = ['morning', 'afternoon', 'evening', 'night'] as const;

describe('skyLook', () => {
  const themes = [...Object.values(THEMES), ...Object.values(PAID_THEMES)] as { hero: Parameters<typeof skyLook>[1] }[];
  it('keeps text readable on the sky and the far hill, in every theme, part of the day and appearance', () => {
    expect(themes.length).toBeGreaterThan(8);
    for (const t of themes) for (const part of PARTS) for (const dark of [false, true]) {
      const l = skyLook(part, t.hero, dark);
      expect(contrast(l.sky, l.ink)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(l.far, l.ink)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('shows stars only at night', () => {
    const hero = themes[0]!.hero;
    expect(PARTS.map((p) => skyLook(p, hero, false).stars)).toEqual([false, false, false, true]);
  });
});

describe('skySlots', () => {
  const kinds = (total: number, focus: number, cap: number) => skySlots(total, focus, cap).map((s) => (s.kind === 'stop' ? s.index : `${s.where} ${s.count}`));
  it('shows every stop when they fit', () => {
    expect(kinds(0, -1, 5)).toEqual([]);
    expect(kinds(1, 0, 5)).toEqual([0]);
    expect(kinds(5, 3, 5)).toEqual([0, 1, 2, 3, 4]);
  });
  it('windows around the current stop and counts the rest', () => {
    expect(kinds(9, 0, 5)).toEqual([0, 1, 2, 3, 'after 5']);
    expect(kinds(9, 4, 5)).toEqual(['before 3', 3, 4, 5, 'after 3']);
    expect(kinds(9, 8, 5)).toEqual(['before 5', 5, 6, 7, 8]);
  });
  it('always shows the current stop and accounts for every habit', () => {
    for (let total = 1; total < 16; total++) for (let cap = 3; cap <= 9; cap++) for (let f = 0; f < total; f++) {
      const s = skySlots(total, f, cap);
      expect(s.length).toBeLessThanOrEqual(cap);
      expect(s.some((x) => x.kind === 'stop' && x.index === f)).toBe(true);
      expect(s.reduce((k, x) => k + (x.kind === 'stop' ? 1 : x.count), 0)).toBe(total);
    }
  });
});

describe('slotAt', () => {
  it('puts one stop at the top, and the ends at the foot of the arc', () => {
    expect(slotAt(0, 1, 0.1, 40)).toEqual({ x: 0.5, y: 0 });
    expect(slotAt(0, 5, 0.1, 40).x).toBeCloseTo(0.1);
    expect(slotAt(4, 5, 0.1, 40).x).toBeCloseTo(0.9);
    expect(slotAt(0, 5, 0.1, 40).y).toBeCloseTo(40);
    expect(slotAt(2, 5, 0.1, 40).y).toBeCloseTo(0);
  });
});

describe('focusOf', () => {
  it('picks now, then next, then the last', () => {
    expect(focusOf(['done', 'now', 'next'])).toBe(1);
    expect(focusOf(['done', 'missed', 'next', 'later'])).toBe(2);
    expect(focusOf(['done', 'done'])).toBe(1);
    expect(focusOf([])).toBe(-1);
  });
});
