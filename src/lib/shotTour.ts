// eslint-disable-next-line no-restricted-imports -- screenshot builds only: one marker file for the CI script, not user media.
import { File, Paths } from 'expo-file-system';

import { go, ROUTES } from './routes';

/**
 * Screenshot builds only (EXPO_PUBLIC_SHOT_TOUR=1, CI's iPhone job): the app opens every screen
 * in turn by itself, because iOS asks "Open in lokin?" for each deep link and nobody is there to
 * tap Open. It writes "<index> <name>" to Documents/shot-tour.txt after each step so the script
 * screenshots the right screen. Ordinary builds never start it.
 */
export function startShotTour(): void {
  if (process.env.EXPO_PUBLIC_SHOT_TOUR !== '1') return;
  const mark = (text: string) => { try { new File(Paths.document, 'shot-tour.txt').write(text); } catch { /* nothing to report to */ } };
  let i = 0;
  const step = () => {
    if (i >= ROUTES.length) { mark('done'); return; }
    const name = ROUTES[i]!;
    try { go(name); } catch { /* a screen that cannot open is still screenshotted */ }
    mark(`${i} ${name}`);
    i += 1;
    setTimeout(step, 4500);
  };
  setTimeout(step, 20_000);
}
