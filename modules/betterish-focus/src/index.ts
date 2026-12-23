import { requireOptionalNativeModule } from 'expo-modules-core';

type Native = {
  hasDndAccess(): boolean;
  openDndAccess(): void;
  /** Android interruption filter: 1 all, 2 priority, 3 none, 4 alarms only, 0 unknown. */
  getDnd(): number;
  setDnd(on: boolean): void;
  isAirplaneOn(): boolean;
  /** True when battery saver leaves Betterish alone. */
  isIgnoringBattery(): boolean;
  /** Shows the system dialog that lets Betterish run in the background. */
  requestIgnoreBattery(): void;
  openAirplaneSettings(): void;
  /** Asks the launcher to place a widget. False when the launcher cannot. */
  pinWidget(name: string): boolean;
  /** How many of this widget are on the home screens. */
  widgetCount(name: string): number;
  /**
   * Shows the home screen icon for a flame mood: `default`, `blazing`, `warm`, `shivering` or `asleep`.
   * Turns that launcher alias on and the others off without closing the app. False when the name is unknown.
   */
  setIconMood(mood: string): boolean;
  /** The icons the launcher has switched on, in the same words, as a comma list. One name is right; two or more, or an empty string, is a broken state. `default` when none of the alias switches was ever set. */
  iconMood(): string;
};

/** Null on web, on iPhone, in tests and in any build without the module. */
export const BetterishFocus = requireOptionalNativeModule<Native>('BetterishFocus');
