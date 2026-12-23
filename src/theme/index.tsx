import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '@/lib/settings';
import { dark, light, type Palette } from './palette';
import { PAID_THEMES } from './paid';
import { themeOf, type HeroSet } from './themes';

export { THEME_NAMES, THEMES, themeOf, type ThemeDef, type ThemeName } from './themes';

export { dark, light, type Palette };

/**
 * Hero block colors. Text on top of them is always dark (#17140f). One shared object: picking a
 * theme swaps its values in place (`applyHero`) and the screens remount to read them.
 */
export const HERO: HeroSet = { ...themeOf('bodega').hero };

/** Point the shared hero colours at a theme. Returns true when they changed. */
export function applyHero(name: string | null | undefined): boolean {
  const next = themeOf(name).hero;
  const changed = (Object.keys(next) as (keyof HeroSet)[]).some((k) => HERO[k] !== next[k]);
  Object.assign(HERO, next);
  const t = themeOf(name);
  TINT.splice(0, TINT.length, ...(t.pro ? [next.rose, next.sky, next.butter, next.sand, next.mint, next.sky] : TINT_WARM));
  return changed;
}

let worn = 'bodega';
const watchers = new Set<() => void>();
/** The theme on screen, for code outside React: the ring screen and the flame over a Reel keep their own copy of Flick. */
export const themeNow = (): string => worn;
/** Called each time the theme on screen changes. */
export function onTheme(cb: () => void): () => void { watchers.add(cb); return () => { watchers.delete(cb); }; }
function announce(name: string): void {
  if (name === worn) return;
  worn = name;
  watchers.forEach((cb) => cb());
}

/** Soft tile backgrounds used behind illustrations (TINT in the design generator). */
const TINT_WARM = ['#f2e3c9', '#f9ddd3', '#dcecd3', '#fbefb8', '#d9e8f2', '#f6d9e0'] as const;
/** Professional themes swap these for the theme's quiet neutrals (`applyHero`). */
export const TINT: string[] = [...TINT_WARM];

export const FLAME = { outer: '#ff6a13', inner: '#ffcf3d', offOuter: '#cbbfa6', offInner: '#e6dcc6' } as const;
export const BADGE = '#d93a1b';
export const ON_HERO = '#17140f';

/** Font families. Titles and big numbers use Gabarito, everything else Inter. */
export const F = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  titleSemi: 'Gabarito_600SemiBold',
  title: 'Gabarito_700Bold',
  heavy: 'Gabarito_800ExtraBold',
} as const;

type Theme = { c: Palette; dark: boolean; onHero: boolean; theme: string; /** A professional theme: flat, quiet shapes and a plain timeline. */ pro: boolean };

const Ctx = createContext<Theme>({ c: light, dark: false, onHero: false, theme: 'bodega', pro: false });

/**
 * `paid` is the bare name of a theme bought in the Spark shop and worn (`chai`). The shell works it out from what
 * is owned and passes it down, so this module reads no feature.
 */
export function ThemeProvider({ children, paid = null }: { children: ReactNode; paid?: string | null }) {
  const system = useColorScheme();
  const mode = useSettings((s) => s.appearance);
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  // Settings saved before themes existed have no name yet.
  const free = useSettings((s) => s.theme as string | undefined) ?? 'bodega';
  // A theme bought in the Spark shop and worn wins over the free one in Settings.
  const name = paid && paid in PAID_THEMES ? paid : free;
  // Before the children draw, so every screen reads the right hero colours.
  applyHero(name);
  useEffect(() => announce(name), [name]);
  const value = useMemo(() => {
    const t = themeOf(name);
    return { c: isDark ? t.dark : t.light, dark: isDark, onHero: false, theme: name, pro: Boolean(t.pro) };
  }, [isDark, name]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Palette used inside hero blocks: dark text on a bright color, in both modes. */
const heroPalette: Palette = {
  ...light,
  ink: '#17140f',
  sub: '#3a342a',
  fill: 'rgba(0,0,0,0.10)',
  line: 'rgba(0,0,0,0.15)',
  seg: '#ffffff',
  tint: '#17140f',
  onink: '#ffffff',
  card: 'rgba(255,255,255,0.55)',
};

export function HeroTheme({ children }: { children: ReactNode }) {
  const t = useContext(Ctx);
  const value = useMemo(() => ({ ...t, c: heroPalette, onHero: true }), [t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);

/**
 * Colours for things drawn by hand inside a `Hero`. Playful themes: dark ink on the bright block, in both modes.
 * Professional themes: the hero is a plain card, so these are the theme's own colours.
 */
export function useHeroInk() {
  const t = useContext(Ctx);
  return useMemo(() => (t.pro
    ? { pro: true, ink: t.c.ink, on: t.c.onink, sub: t.c.sub, soft: t.c.fill, line: t.c.line, chip: t.c.fill }
    : { pro: false, ink: '#17140f', on: '#ffffff', sub: '#3c3a44', soft: 'rgba(0,0,0,0.12)', line: 'rgba(0,0,0,0.15)', chip: 'rgba(255,255,255,.6)' }), [t.pro, t.c]);
}
