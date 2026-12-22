import { LOOKS } from '@/features/flame/art';
import type { Mood } from '@/features/flame/mood';

import { QUOTES, roastsFor, SLIDE, TOPICS, type RoastLang } from './lines';

/** Everything the ring screen needs to look and talk like lokin, as one table for the phone to keep. */
export function ringStyle(lang: RoastLang) {
  const looks = Object.fromEntries((Object.keys(LOOKS) as Mood[]).map((m) => [m, { k: LOOKS[m].k, shapes: LOOKS[m].shapes }]));
  const roasts = lang === 'Off' ? {} : Object.fromEntries(TOPICS.map((t) => [t, roastsFor(t, lang)]));
  return { looks, quotes: QUOTES, roasts, slide: SLIDE };
}
