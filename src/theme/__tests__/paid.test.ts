import { THEME_NAMES, THEMES, themeOf } from '@/theme';
import { PAID_THEMES, PAID_THEME_IDS } from '@/theme/paid';
import { light } from '@/theme/palette';
import { ON_HERO } from '@/theme';

const lum = (hex: string) => {
  const ch = [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe('themes sold in the Spark shop', () => {
  it('SPARK-190 there are five, apart from the five free themes, which did not change', () => {
    expect(PAID_THEME_IDS).toEqual(['monsoon', 'chai', 'neon', 'dusk', 'diwali']);
    expect(THEME_NAMES.slice(0, 5)).toEqual(['bodega', 'matcha', 'blueprint', 'bubblegum', 'newsprint']);
    for (const id of PAID_THEME_IDS) expect(THEME_NAMES).not.toContain(id);
    expect(themeOf('chai')).toBe(PAID_THEMES.chai);
    expect(themeOf('matcha')).toBe(THEMES.matcha);
    expect(themeOf('nope')).toBe(THEMES.bodega);
  });

  it('SPARK-191 every token is there and text reads in light and dark', () => {
    for (const id of PAID_THEME_IDS) {
      const t = PAID_THEMES[id]!;
      for (const mode of ['light', 'dark'] as const) {
        const p = t[mode];
        expect(Object.keys(p).sort()).toEqual(Object.keys(light).sort());
        for (const bg of [p.paper, p.card]) {
          expect({ id, mode, t: 'ink', ok: contrast(p.ink, bg) >= 7 }).toEqual({ id, mode, t: 'ink', ok: true });
          expect({ id, mode, t: 'sub', ok: contrast(p.sub, bg) >= 4.5 }).toEqual({ id, mode, t: 'sub', ok: true });
          expect({ id, mode, t: 'tint', ok: contrast(p.tint, bg) >= 4.5 }).toEqual({ id, mode, t: 'tint', ok: true });
        }
        expect({ id, mode, t: 'onink', ok: contrast(p.onink, p.ink) >= 7 }).toEqual({ id, mode, t: 'onink', ok: true });
      }
      for (const [k, hex] of Object.entries(t.hero)) expect({ id, k, ok: contrast(ON_HERO, hex) >= 4.5 }).toEqual({ id, k, ok: true });
    }
  });
});
