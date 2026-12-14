import { AppState, Platform } from 'react-native';

import { LokinFocus } from '../../../modules/lokin-focus/src';

/**
 * The phone side of quiet Zen. Safe everywhere: off Android, or in a build without the module,
 * everything reads false and every call does nothing. Nothing here can switch airplane mode,
 * because Android does not allow it. It only reads it and opens the system screen.
 */

/** The platform quiet Zen can act on, or `other` when there is nothing it can do (iPhone, web, no module). */
export const quietPlatform = (): string => (Platform.OS === 'android' && LokinFocus != null ? 'android' : 'other');

export function hasDndAccess(): boolean {
  try { return LokinFocus?.hasDndAccess() ?? false; } catch { return false; }
}

export function openDndAccess(): void {
  try { LokinFocus?.openDndAccess(); } catch { /* the settings page is missing on this phone */ }
}

/** True when Do Not Disturb is on in any form. Android filter 1 is "all notifications", 0 is unknown. */
export function dndIsOn(): boolean {
  try { const f = LokinFocus?.getDnd() ?? 0; return f > 1; } catch { return false; }
}

export function setDnd(on: boolean): void {
  try { LokinFocus?.setDnd(on); } catch { /* no access, nothing changes */ }
}

export function isAirplaneOn(): boolean {
  try { return LokinFocus?.isAirplaneOn() ?? false; } catch { return false; }
}

export function openAirplaneSettings(): void {
  try { LokinFocus?.openAirplaneSettings(); } catch { /* the panel is missing on this phone */ }
}

/** Calls back each time the app comes back to the front, for a recheck after a settings screen. */
export function onReturn(fn: () => void): () => void {
  const sub = AppState.addEventListener('change', (s) => { if (s === 'active') fn(); });
  return () => sub.remove();
}
