import { Platform } from 'react-native';

import { BetterishFocus } from '../../../modules/betterish-focus/src';

/** True when this phone can ask its launcher to place a widget from inside the app. */
export const canPin = (): boolean => Platform.OS === 'android' && BetterishFocus != null && typeof BetterishFocus.pinWidget === 'function';

/** Asks the launcher to place the widget. The person confirms on the system card. False when it cannot. */
export function pinWidget(name: string): boolean {
  if (!canPin()) return false;
  try { return BetterishFocus!.pinWidget(name) === true; } catch { return false; }
}

/** How many of this widget are on the home screens. Zero when unknown. */
export function widgetCount(name: string): number {
  if (!canPin()) return 0;
  try { return BetterishFocus!.widgetCount(name) ?? 0; } catch { return 0; }
}
