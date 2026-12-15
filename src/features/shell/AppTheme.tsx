import type { ReactNode } from 'react';

import { useGrindLook } from '@/features/habits/look';
import { useStat } from '@/lib/stats';
import { ThemeProvider } from '@/theme';
import { PAID_THEMES } from '@/theme/paid';

/** The one id a paid theme is stored under, in the shop and in the grind look: `theme:chai`. */
export const themeItemId = (name: string): string => `theme:${name}`;

/**
 * The paid theme to wear, as its bare name (`chai`), or null. It is worn only while it is owned: a theme that was
 * worn and is not owned (a look that has not synced yet, or a saved value from another phone) falls back to the
 * free one in Settings. Older saves held the bare name, so both forms read.
 */
export function paidThemeOf(worn: string | null | undefined, owned: readonly string[]): string | null {
  if (!worn) return null;
  const name = worn.startsWith('theme:') ? worn.slice('theme:'.length) : worn;
  return name in PAID_THEMES && owned.includes(themeItemId(name)) ? name : null;
}

/** The paid theme worn right now. Reads the grind look and what is owned, so the theme module needs neither. */
export function usePaidTheme(): string | null {
  const worn = useGrindLook((s) => s.theme ?? null);
  const owned = useStat('spark.owned');
  return paidThemeOf(worn, owned ?? []);
}

/** The app's theme: Settings picks a free theme, a bought and worn theme from the Spark shop wins over it. */
export function AppTheme({ children }: { children: ReactNode }) {
  return <ThemeProvider paid={usePaidTheme()}>{children}</ThemeProvider>;
}
