import { applyHero, HERO, ON_HERO, THEME_NAMES, THEMES, themeOf } from '@/theme';
import { THEME_IDS } from '@/lib/settings';
import { light } from '@/theme/palette';

const lum = (hex: string) => {
  const ch = [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
};
const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

describe('themes', () => {
  it('UI-Theme-01 there are eight themes, Bodega first, each with every palette token in light and dark', () => {
    expect(THEME_NAMES[0]).toBe('bodega');
    expect(THEME_NAMES).toHaveLength(8);
    expect(THEME_NAMES).toEqual([...THEME_IDS]);
    for (const n of THEME_NAMES) {
      expect(Object.keys(THEMES[n].light).sort()).toEqual(Object.keys(light).sort());
      expect(Object.keys(THEMES[n].dark).sort()).toEqual(Object.keys(light).sort());
      expect(Object.keys(THEMES[n].hero).sort()).toEqual(['butter', 'mint', 'pop', 'rose', 'sand', 'sky']);
      expect(THEMES[n].label.length).toBeGreaterThan(2);
    }
  });

  it('UI-Theme-02 text stays readable in every theme: ink 7:1, sub and tint 4.5:1 on paper and card', () => {
    for (const n of THEME_NAMES) for (const mode of ['light', 'dark'] as const) {
      const p = THEMES[n][mode];
      for (const bg of [p.paper, p.card]) {
        expect({ n, mode, t: 'ink', ok: contrast(p.ink, bg) >= 7 }).toEqual({ n, mode, t: 'ink', ok: true });
        expect({ n, mode, t: 'sub', ok: contrast(p.sub, bg) >= 4.5 }).toEqual({ n, mode, t: 'sub', ok: true });
        expect({ n, mode, t: 'tint', ok: contrast(p.tint, bg) >= 4.5 }).toEqual({ n, mode, t: 'tint', ok: true });
      }
      expect({ n, mode, t: 'onink', ok: contrast(p.onink, p.ink) >= 7 }).toEqual({ n, mode, t: 'onink', ok: true });
    }
  });

  it('UI-Theme-03 dark text reads on every hero colour of every theme', () => {
    for (const n of THEME_NAMES) for (const [k, hex] of Object.entries(THEMES[n].hero)) {
      expect({ n, k, ok: contrast(ON_HERO, hex) >= 4.5 }).toEqual({ n, k, ok: true });
    }
  });

  it('UI-Theme-04 an unknown or missing theme name falls back to Bodega', () => {
    expect(themeOf(undefined)).toBe(THEMES.bodega);
    expect(themeOf('nope')).toBe(THEMES.bodega);
    expect(themeOf('matcha')).toBe(THEMES.matcha);
  });

  it('UI-Theme-05 applying a theme swaps the shared hero colours in place', () => {
    applyHero('matcha');
    expect(HERO.pop).toBe(THEMES.matcha.hero.pop);
    applyHero('bodega');
    expect(HERO.pop).toBe('#ff5c39');
  });
});
