import { diffDays, dayKey, type Ms } from '@/lib/time';
import { latest, type RecapSnapshot } from './store';

/** The snapshot to show as the missed-recap screen on launch, or undefined. Shown once, and only when unseen and recent. */
export function missedRecap(snaps: readonly RecapSnapshot[], at: Ms): RecapSnapshot | undefined {
  const s = latest(snaps);
  if (!s || s.seenAt !== null || s.interstitialShownAt !== null) return undefined;
  return diffDays(dayKey(at), dayKey(s.scheduledFor)) <= 2 ? s : undefined;
}
