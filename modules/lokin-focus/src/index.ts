import { requireOptionalNativeModule } from 'expo-modules-core';

type Native = {
  hasDndAccess(): boolean;
  openDndAccess(): void;
  /** Android interruption filter: 1 all, 2 priority, 3 none, 4 alarms only, 0 unknown. */
  getDnd(): number;
  setDnd(on: boolean): void;
  isAirplaneOn(): boolean;
  openAirplaneSettings(): void;
};

/** Null on web, on iPhone, in tests and in any build without the module. */
export const LokinFocus = requireOptionalNativeModule<Native>('LokinFocus');
