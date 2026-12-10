import * as Notifications from 'expo-notifications';

import { missedRecap } from '@/features/recap/launch';
import { closePeriods } from '@/features/recap/snapshot';
import { sweepMedia } from '@/lib/media';
import { registry } from '@/lib/registry';
import { go } from '@/lib/routes';
import { isSignedIn, useSettings } from '@/lib/settings';
import { now, type Ms } from '@/lib/time';

/**
 * Run once at app start, after the stores load: remove orphaned media files (D20), then open the
 * missed recap full screen once (SCOPE, D18) for a signed in, onboarded person. RecapPing marks it
 * shown, so the next launch does not open it again.
 */
export async function onLaunch(at: Ms = now()): Promise<{ recap: boolean; swept: number }> {
  await registry.whenHydrated(undefined, 2000);
  const swept = await sweepMedia(at).then((r) => r.removed).catch(() => 0);
  const s = useSettings.getState();
  if (!isSignedIn(s) || !s.onboarded) return { recap: false, swept };
  // Make the recap for any week or month that ended while the app was closed, here, so the missed
  // recap never depends on recap's own boot step having run first.
  try {
    closePeriods(at);
  } catch {
    // A recap that cannot be computed must not stop the app from opening.
  }
  const snaps = (registry.get('recap')?.snapshot() as { snapshots?: Parameters<typeof missedRecap>[0] } | undefined)?.snapshots ?? [];
  // A launch caused by tapping a notification opens that notification's screen, never the recap screen on top.
  const fromNotification = await Notifications.getLastNotificationResponseAsync().then((r) => r != null).catch(() => false);
  const missed = missedRecap(snaps, at, { fromNotification });
  if (missed) go('RecapPing');
  return { recap: Boolean(missed), swept };
}

let launched: Promise<{ recap: boolean; swept: number }> | null = null;

/**
 * Run `onLaunch` once per app start. React may mount the root layout twice (StrictMode, web), and
 * each mount would otherwise open the missed recap again.
 */
export function launchOnce(at: Ms = now()): Promise<{ recap: boolean; swept: number }> {
  launched ??= onLaunch(at);
  return launched;
}
