import { usePings } from '@/lib/notify';
import { setSettings } from '@/lib/settings';
import { parseClock } from '@/lib/time';
import { empty, useAccount } from './store';

/**
 * D24 moved `travelTime` to settings and the brief time to `pings.briefMin`. A v1 user who changed
 * either keeps the change: copy it across once, then put the account back to the defaults so a
 * later run never overrides what the user sets in the new place. Returns true when it moved something.
 */
export function adoptAccountPrefs(): boolean {
  const a = useAccount.getState();
  const d = empty();
  let moved = false;
  if (a.travelTime !== d.travelTime) {
    setSettings({ travelTime: a.travelTime });
    moved = true;
  }
  if (a.briefTime !== d.briefTime) {
    const min = parseClock(a.briefTime);
    if (min !== null) usePings.getState().set({ briefMin: min });
    moved = true;
  }
  if (moved) useAccount.setState({ travelTime: d.travelTime, briefTime: d.briefTime });
  return moved;
}
