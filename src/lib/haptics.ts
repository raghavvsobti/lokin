/**
 * The only file that imports `expo-haptics` (D23). Every call is fire and forget: it does nothing
 * on the web or when the user turned haptics off, and a failing motor never reaches the caller.
 */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { useSettings } from './settings';

/** Runs one haptic call when haptics are allowed. Swallows every failure. */
function fire(run: () => Promise<void>): void {
  if (Platform.OS === 'web') return;
  if ((useSettings.getState() as { haptics?: boolean }).haptics === false) return;
  try {
    Promise.resolve(run()).catch(() => undefined);
  } catch {
    // A missing native module throws synchronously. A buzz is never worth a crash.
  }
}

/** Haptic feedback for taps, selections and outcomes. */
export const haptic = {
  /** A light tap, for pressing a button. */
  tap: (): void => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** A selection tick, for changing a pick or a toggle. */
  select: (): void => fire(() => Haptics.selectionAsync()),
  /** Something worked. */
  success: (): void => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Something needs a second look. */
  warning: (): void => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  /** Something failed. */
  error: (): void => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};
