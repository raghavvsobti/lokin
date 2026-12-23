import { LOOKS, type Look } from '@/features/flame/art';
import type { Mood } from '@/features/flame/mood';

import { QUOTES, roastsFor, SLIDE, TOPICS, type RoastLang } from './lines';

/** Everything the ring screen needs to look and talk like Betterish, as one table for the phone to keep. */
export function ringStyle(lang: RoastLang, wear: Record<Mood, Look> = LOOKS) {
  const looks = Object.fromEntries((Object.keys(wear) as Mood[]).map((m) => [m, { k: wear[m].k, shapes: wear[m].shapes }]));
  const roasts = lang === 'Off' ? {} : Object.fromEntries(TOPICS.map((t) => [t, roastsFor(t, lang)]));
  return { looks, quotes: QUOTES, roasts, slide: SLIDE };
}
