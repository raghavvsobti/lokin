import { AppState } from 'react-native';

import { LokinUsage, type AppUse } from '../../../modules/lokin-usage/src';
import { atMin, dayKey, now, type Day } from '@/lib/time';

/** True when this build can read usage at all (Android with the module). */
export const canRead = (): boolean => LokinUsage != null;

export function hasAccess(): boolean {
  try { return LokinUsage?.hasAccess() ?? false; } catch { return false; }
}

export async function openAccess(): Promise<void> {
  try { await LokinUsage?.openAccessSettings(); } catch { /* the settings page is missing on this phone */ }
}

/** Usage for one calendar day, up to now for today. */
export async function readDay(day: Day): Promise<AppUse[]> {
  if (!LokinUsage) return [];
  const start = atMin(day, 0);
  const end = day === dayKey() ? now() : atMin(day, 24 * 60);
  try { return await LokinUsage.usageBetween(start, end); } catch { return []; }
}

/** Calls back when the app comes back to the front, for a recheck after the settings page. */
export function onReturn(fn: () => void): () => void {
  const sub = AppState.addEventListener('change', (s) => { if (s === 'active') fn(); });
  return () => sub.remove();
}
