import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '@/lib/settings';
import { dark, light, type Palette } from './palette';

export { dark, light, type Palette };

/** Hero block colors. Text on top of them is always dark (#17140f). */
export const HERO = {
  pop: '#ff5c39',
  rose: '#f6a9bd',
  sky: '#92c7ff',
  butter: '#ffd447',
  sand: '#f0c892',
  mint: '#8fe0b0',
} as const;

/** Soft tile backgrounds used behind illustrations (TINT in the design generator). */
export const TINT = ['#f2e3c9', '#f9ddd3', '#dcecd3', '#fbefb8', '#d9e8f2', '#f6d9e0'] as const;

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

type Theme = { c: Palette; dark: boolean; onHero: boolean };

const Ctx = createContext<Theme>({ c: light, dark: false, onHero: false });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const mode = useSettings((s) => s.appearance);
  const isDark = mode === 'dark' || (mode === 'system' && system === 'dark');
  const value = useMemo(() => ({ c: isDark ? dark : light, dark: isDark, onHero: false }), [isDark]);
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
