import { addDays, dayKey, now } from '@/lib/time';

import { canHealth, readHealth } from './health';
import { useGlow } from './store';

const EVERY_MS = 15 * 60 * 1000;
let running: Promise<boolean> | null = null;

/** Pull the last 7 days from Health Connect when it is on. At most every 15 minutes unless forced. */
export function syncHealthNow(force = false): Promise<boolean> {
  const h = useGlow.getState().health;
  if (!canHealth || !h?.on) return Promise.resolve(false);
  if (!force && h.at && now() - h.at < EVERY_MS) return Promise.resolve(false);
  running ??= (async () => {
    try {
      const today = dayKey();
      const rows = await readHealth(Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)));
      if (rows.length) useGlow.getState().syncHealth(rows);
      return rows.length > 0;
    } catch {
      return false;
    } finally {
      running = null;
    }
  })();
  return running;
}
