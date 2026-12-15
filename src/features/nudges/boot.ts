import { AppState } from 'react-native';

import { useInbox } from '@/lib/inbox';
import { registry } from '@/lib/registry';

import { answeredFrom, freshAnswered } from './answered';
import { applyIcon, onIconAppState } from './icon';
import { useNudges } from './store';

/** Copy newly answered pings from the Inbox into the nudges store. */
export function syncAnswered(): void {
  const fresh = freshAnswered(useNudges.getState().answered, answeredFrom(useInbox.getState().items));
  if (fresh.length) useNudges.getState().addAnswered(fresh);
}

/**
 * At launch: keep a list of pings the person opened in time, and bring the home screen icon (if the feature is
 * on and the person asked for it) in line with the flame at the cold start. Later changes wait for the app to
 * stay in the background for 5 seconds.
 */
export async function bootNudges(): Promise<void> {
  await registry.whenHydrated(['nudges', 'inbox'] as never, 2000);
  syncAnswered();
  useInbox.subscribe(syncAnswered);
  applyIcon();
}

if (typeof jest === 'undefined') {
  void bootNudges();
  AppState.addEventListener('change', onIconAppState);
}
