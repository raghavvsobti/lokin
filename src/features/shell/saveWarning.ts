import { onStorageError } from '@/lib/storage';
import { now } from '@/lib/time';
import { toast } from '@/ui/feedback';

/** One warning per burst: several stores failing together is one problem for the person. */
const QUIET_MS = 60_000;
let lastShown = -Infinity;
let off: (() => void) | null = null;

/**
 * Tell the person when the phone refused to save their data (PLATFORM Store-18). Storage already
 * retries and keeps the change in memory; without this toast a full phone would lose it silently.
 * Safe to call more than once.
 */
export function watchSaveErrors(): () => void {
  if (off) return off;
  off = onStorageError(() => {
    const at = now();
    if (at - lastShown < QUIET_MS) return;
    lastShown = at;
    toast("Couldn't save. Your phone may be full.");
  });
  return off;
}
