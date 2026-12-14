import { requireOptionalNativeModule } from 'expo-modules-core';

type Native = {
  hasDndAccess(): boolean;
  openDndAccess(): void;
  /** Android interruption filter: 1 all, 2 priority, 3 none, 4 alarms only, 0 unknown. */
  getDnd(): number;
  setDnd(on: boolean): void;
  isAirplaneOn(): boolean;
  /** True when battery saver leaves lokin alone. */
  isIgnoringBattery(): boolean;
  /** Shows the system dialog that lets lokin run in the background. */
  requestIgnoreBattery(): void;
  openAirplaneSettings(): void;
  /** Asks the launcher to place a widget. False when the launcher cannot. */
  pinWidget(name: string): boolean;
  /** How many of this widget are on the home screens. */
  widgetCount(name: string): number;
};

/** Null on web, on iPhone, in tests and in any build without the module. */
export const LokinFocus = requireOptionalNativeModule<Native>('LokinFocus');
