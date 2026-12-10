import { dayKey, diffDays, type Ms } from '@/lib/time';
import type { RecapSnapshot } from './store';

/** How the app came to the front. A cold launch has `backgroundMs` null. */
export type LaunchCtx = { fromNotification?: boolean; backgroundMs?: number | null };

const MIN = 60_000;
/** A snapshot is shown only while it is younger than this many days. */
const MAX_AGE_DAYS = { Week: 8, Month: 32 } as const;

/**
 * The snapshot to show as the missed-recap screen, or undefined (docs/specs/brain-learn.md J). All of these hold:
 * a cold launch, or a foreground after 30 minutes away; not opened from a notification; the newest full
 * snapshot is unseen and not shown before; it dropped at least 15 minutes ago (a notification still being
 * delivered is not doubled); and it is younger than 8 days (week) or 32 days (month). A quiet (thin) recap never shows.
 */
export function missedRecap(snaps: readonly RecapSnapshot[], at: Ms, ctx: LaunchCtx = {}): RecapSnapshot | undefined {
  if (ctx.fromNotification) return undefined;
  if (ctx.backgroundMs != null && ctx.backgroundMs < 30 * MIN) return undefined;
  const s = [...snaps].filter((x) => x.deletedAt === null && x.kind !== 'thin').sort((a, b) => b.scheduledFor - a.scheduledFor || b.endDay.localeCompare(a.endDay))[0];
  if (!s || s.seenAt !== null || s.interstitialShownAt !== null) return undefined;
  if (at - s.scheduledFor < 15 * MIN) return undefined;
  return diffDays(dayKey(s.scheduledFor), dayKey(at)) < MAX_AGE_DAYS[s.period] ? s : undefined;
}
