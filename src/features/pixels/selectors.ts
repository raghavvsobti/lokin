import { defineStat, registerStats } from '@/lib/stats';
import { dayKey } from '@/lib/time';

import { pixelsFor, type Lens, type Pixels } from './logic';

declare module '@/lib/stats' {
  interface StatMap {
    /** One year of days coloured by a lens. Reads mood, habits, check-in, sleep and water. */
    'pixels.year': { arg: { lens: Lens; year: number }; value: Pixels };
  }
}

registerStats([
  defineStat({ id: 'pixels.year', needs: ['journal', 'habits', 'checkin', 'glow', 'water'], fn: (s, at, a) => pixelsFor(s, a.lens, a.year, dayKey(at)) }),
]);
