import { AppState } from 'react-native';

import { registry } from '@/lib/registry';
import { now } from '@/lib/time';
import { closePeriods } from './snapshot';

/**
 * Build the recaps that came due while the app was closed, at launch and whenever the app comes back
 * to the front, so Brain's "New", the Inbox item and the missed-recap screen exist without opening
 * Report first. closePeriods never duplicates a snapshot.
 */
export async function bootRecap(): Promise<void> {
  await registry.whenHydrated(['recap', 'habits', 'journal', 'reading', 'gym'] as never, 2000);
  try { closePeriods(now()); } catch { /* Report shows the error and a Try again button. */ }
}

if (typeof jest === 'undefined') {
  void bootRecap();
  AppState.addEventListener('change', (s) => { if (s === 'active') void bootRecap(); });
}
