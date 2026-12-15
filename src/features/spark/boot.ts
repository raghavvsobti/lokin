import { AppState } from 'react-native';

import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';

import { rollWindow } from './actions';
import { payJar, syncHooks } from './hookActions';
import { STORES } from './stores';

/** Once a day, at launch and when the app comes back to the front: move days that left the window into `before`. */
export async function bootSpark(): Promise<void> {
  const hydrated = await registry.whenHydrated([...STORES] as never, 2000);
  // Stores that did not load in time read as empty. Rolling now would write a wrong baseline, so wait for the next open.
  if (hydrated !== 'ok') return;
  // A first launch writes nothing: an untouched phone must still read as empty, so sample data stays on offer.
  if (!useSettings.getState().onboarded) return;
  try { rollWindow(); } catch { /* Spark keeps the window it has. The next open tries again. */ }
  try { payJar(); syncHooks(); } catch { /* The next open gives what is owed. */ }
}

if (typeof jest === 'undefined') {
  void bootSpark();
  AppState.addEventListener('change', (s) => { if (s === 'active') void bootSpark(); });
}
