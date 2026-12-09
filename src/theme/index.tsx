import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '@/lib/settings';
import { dark, light, type Palette } from './palette';

export { dark, light, type Palette };

/** Hero block colors. Text on top of them is always dark (#1d1d1f). */
export const HERO = {
  lime: '#c6ff3d',
  pink: '#ff9fd0',
  lav: '#c9bcff',
  yellow: '#ffe45c',
  caffeine: '#ffd9a8',
} as const;

/** Soft tile backgrounds used behind illustrations (TINT in the design generator). */
export const TINT = ['#e6e0f6', '#f8e1ee', '#ddf1e6', '#fff1bd', '#dfeefa', '#ffe7d6'] as const;

export const FLAME = { outer: '#ff6a13', inner: '#ffcf3d', offOuter: '#c9c3d6', offInner: '#e6e0f6' } as const;
export const BADGE = '#ff4f8b';
export const ON_HERO = '#1d1d1f';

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
  ink: '#1d1d1f',
  sub: '#3c3a44',
  fill: 'rgba(0,0,0,0.10)',
  line: 'rgba(0,0,0,0.15)',
  seg: '#ffffff',
  tint: '#1d1d1f',
  onink: '#ffffff',
  card: 'rgba(255,255,255,0.55)',
};

export function HeroTheme({ children }: { children: ReactNode }) {
  const t = useContext(Ctx);
  const value = useMemo(() => ({ ...t, c: heroPalette, onHero: true }), [t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useTheme = () => useContext(Ctx);
