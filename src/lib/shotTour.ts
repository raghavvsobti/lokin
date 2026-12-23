// eslint-disable-next-line no-restricted-imports -- screenshot builds only: marker files for the CI script, not user media.
import { File, Paths } from 'expo-file-system';

import { go, ROUTES } from './routes';
import { now } from './time';

/**
 * Screenshot builds only (EXPO_PUBLIC_SHOT_TOUR=1, CI's iPhone job): the app opens every screen in
 * turn by itself, because iOS asks "Open in Betterish?" for each deep link. The app and the script take
 * turns through two files in Documents: the app writes "ready <index> <name>" once a screen has
 * settled, the script screenshots it and writes "<index>" to shot-go.txt, and only then does the
 * app move on. Ordinary builds never start it.
 */
export function startShotTour(): void {
  if (process.env.EXPO_PUBLIC_SHOT_TOUR !== '1') return;
  const write = (name: string, text: string) => { try { new File(Paths.document, name).write(text); } catch { /* nothing to report to */ } };
  const read = (name: string): string => { try { const f = new File(Paths.document, name); return f.exists ? f.textSync().trim() : ''; } catch { return ''; } };
  write('shot-go.txt', '');
  const step = (i: number) => {
    if (i >= ROUTES.length) { write('shot-tour.txt', 'done'); return; }
    const name = ROUTES[i]!;
    try { go(name); } catch { /* a screen that cannot open is still screenshotted */ }
    setTimeout(() => {
      write('shot-tour.txt', `ready ${i} ${name}`);
      const started = now();
      const wait = () => {
        // Move on once the script took the shot, or after 60 s so one stuck shot does not stop the run.
        if (read('shot-go.txt') === String(i) || now() - started > 60_000) step(i + 1);
        else setTimeout(wait, 300);
      };
      wait();
    }, 2500);
  };
  setTimeout(() => step(0), 20_000);
}
