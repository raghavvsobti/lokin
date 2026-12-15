import type { Palette } from './palette';

export type HeroSet = { pop: string; rose: string; sky: string; butter: string; sand: string; mint: string };
export type ThemeDef = { label: string; blurb: string; light: Palette; dark: Palette; hero: HeroSet };

/** The surface tokens a theme changes. Map, water and danger colours stay the same everywhere. */
type Skin = Pick<Palette, 'paper' | 'card' | 'ink' | 'sub' | 'line' | 'fill' | 'tint' | 'onink' | 'pop'>;
export const skin = (base: Palette, s: Skin, isDark: boolean): Palette => ({
  ...base, ...s,
  pass: isDark ? s.fill : s.ink, seg: isDark ? base.seg : s.card, bar: isDark ? base.bar : s.card, road: isDark ? base.road : s.card,
});
