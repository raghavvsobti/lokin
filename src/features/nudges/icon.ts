/**
 * The mood app icon (Android). Rules, in one place so a test can hold every one:
 * - the switch is off until the person turns it on,
 * - the icon changes at most once a day, and only when the mood really changed,
 * - only after Betterish stayed in the background for 5 seconds, or at the next cold start,
 * - an icon state that shows more than one launcher entry, or none, is repaired,
 * - never on web or iPhone.
 *
 * Today the feature is OFF for everyone (`moodIcon.enabled`): switching the launcher entry needs the real
 * activity to be renamed behind an alias, and static shortcuts, widget taps and pinned launcher entries all
 * name `MainActivity`. Until that can be done safely the manifest keeps `.MainActivity` as the one launcher
 * entry, nothing here touches the phone, and the Settings row is hidden. The flame's mood still shows in the app.
 */
import * as QuickActions from 'expo-quick-actions';
import { Platform } from 'react-native';

import type { Mood } from '@/features/flame/mood';
import { BetterishFocus } from '../../../modules/betterish-focus/src';
import { stat } from '@/lib/stats';
import { dayKey, type Day } from '@/lib/time';

import { useNudges, type IconPick, type NudgesData } from './store';

/** The one switch that turns the whole feature on. False: the row is hidden and the phone is never touched. */
export const moodIcon = { enabled: false };

/** At most this many icon changes a day. */
export const MAX_SWITCHES = 1;
/** The app must stay in the background this long before the icon may change. */
export const BACKGROUND_MS = 5000;

export type IconState = Pick<NudgesData, 'iconOn' | 'iconPick' | 'iconDay' | 'iconSwitches'>;

/** What to do now: the icon to set and whether it counts toward the day's 3, or null to leave it. */
export function nextIcon(s: IconState, mood: Mood, day: Day): { pick: IconPick; counted: boolean } | null {
  // Switched off: put the plain icon back once, and do not count it.
  if (!s.iconOn) return s.iconPick === 'default' ? null : { pick: 'default', counted: false };
  if (s.iconPick === mood) return null;
  if (s.iconDay === day && s.iconSwitches >= MAX_SWITCHES) return null;
  return { pick: mood, counted: true };
}

/** True on a phone that can change its icon: Android with the native module. */
export const iconSupported = (): boolean => moodIcon.enabled && Platform.OS === 'android' && !!BetterishFocus?.setIconMood;

/** The launcher entries the phone has switched on. One is right; none or several is a broken state. */
const enabledIcons = (shown: string | undefined): string[] => (shown ?? 'default').split(',').map((x) => x.trim()).filter(Boolean);

/**
 * Called after the app stayed in the background, and at a cold start. Reads the flame's mood, asks `nextIcon`
 * and sets the icon through the native module. Returns true when it changed the icon.
 */
export function applyIcon(): boolean {
  if (!iconSupported()) return false;
  try {
    const st = useNudges.getState();
    // The phone is the truth: after a restore or an update the saved pick can be stale.
    const shown = enabledIcons(BetterishFocus!.iconMood?.() ?? st.iconPick);
    const mood = stat('flame.mood') ?? 'warm';
    const day = dayKey();
    // More than one launcher entry (two icons on the home screen) or none: put one right back, whatever the day's count says.
    if (shown.length !== 1) {
      const want: IconPick = st.iconOn ? mood : 'default';
      if (!BetterishFocus!.setIconMood(want)) return false;
      st.noteIcon(want, day, false);
      return true;
    }
    const step = nextIcon({ iconOn: st.iconOn, iconPick: (shown[0] as IconPick) || 'default', iconDay: st.iconDay, iconSwitches: st.iconSwitches }, mood, day);
    if (!step) return false;
    if (!BetterishFocus!.setIconMood(step.pick)) return false;
    st.noteIcon(step.pick, day, step.counted);
    // Some launchers drop the app's shortcuts when the launcher entry changes. Publish them again.
    // Loaded here, not at the top: the quick feature pulls in the theme, which this file must not wait for at start-up.
    try {
      const { shortcutItems } = require('@/features/quick/shortcuts') as typeof import('@/features/quick/shortcuts');
      void Promise.resolve(QuickActions.setItems(shortcutItems())).catch(() => undefined);
    } catch { /* shortcuts are optional */ }
    return true;
  } catch {
    return false;
  }
}

let away: ReturnType<typeof setTimeout> | null = null;

/** App state changes. The icon is only touched once the app has been in the background for `BACKGROUND_MS`; coming back cancels it. */
export function onIconAppState(state: string): void {
  if (away) { clearTimeout(away); away = null; }
  if (state !== 'background') return;
  away = setTimeout(() => { away = null; applyIcon(); }, BACKGROUND_MS);
}

/** Test helper. */
export function resetIconTimer(): void {
  if (away) clearTimeout(away);
  away = null;
}
