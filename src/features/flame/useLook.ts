import { useMemo } from 'react';

import { useTheme } from '@/theme';
import { flickInk } from '@/theme/flick';
import { themeOf } from '@/theme/themes';

import { looksOf, type Look } from './art';
import type { Mood } from './mood';

/** Flick in one mood, wearing the theme on screen. */
export function useLook(mood: Mood): Look {
  const { theme, dark } = useTheme();
  const looks = useMemo(() => looksOf(flickInk(themeOf(theme), dark)), [theme, dark]);
  return looks[mood];
}
