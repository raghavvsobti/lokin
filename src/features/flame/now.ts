import { themeNow } from '@/theme';
import { flickInk } from '@/theme/flick';
import { themeOf } from '@/theme/themes';

import { looksOf, type Look } from './art';
import type { Mood } from './mood';

/** Flick in the theme on screen, for the native screens that keep a copy and draw it with the app closed. */
export const looksNow = (): Record<Mood, Look> => looksOf(flickInk(themeOf(themeNow())));
