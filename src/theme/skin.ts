import type { Palette } from './palette';

export type HeroSet = { pop: string; rose: string; sky: string; butter: string; sand: string; mint: string };
/**
 * `pro` themes change more than colour: flat cards with hairline borders, no sticker shadows or tilt,
 * Inter for titles, and the day drawn as a plain timeline in place of the cartoon road.
 */
export type ThemeDef = { label: string; blurb: string; light: Palette; dark: Palette; hero: HeroSet; pro?: boolean; /** Flick's belly, for a theme whose butter is too close to its accent. */ belly?: string };

/** The surface tokens a theme changes. Map, water and danger colours stay the same everywhere. */
type Skin = Pick<Palette, 'paper' | 'card' | 'ink' | 'sub' | 'line' | 'fill' | 'tint' | 'onink' | 'pop'>;
export const skin = (base: Palette, s: Skin, isDark: boolean): Palette => ({
  ...base, ...s,
  pass: isDark ? s.fill : s.ink, seg: isDark ? base.seg : s.card, bar: isDark ? base.bar : s.card, road: isDark ? base.road : s.card,
});
