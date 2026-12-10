import { AppState } from 'react-native';

import { registry } from '@/lib/registry';
import { dayKey, type Day } from '@/lib/time';
import { purgeBin } from './actions';

let last: Day | null = null;

/** Purge once per local day. */
function daily(): void {
  const today = dayKey();
  if (last === today) return;
  last = today;
  purgeBin();
}

/**
 * Runs once at launch: empty the bin of notes older than 30 days when the notes store has loaded, then
 * again whenever the app comes back to the front or an hour passes on a new day (not when a screen opens).
 */
void registry.whenHydrated(['notes']).then(daily);
AppState.addEventListener('change', (s) => {
  if (s === 'active') daily();
});
const timer = setInterval(daily, 3_600_000) as unknown as { unref?: () => void };
timer.unref?.();
