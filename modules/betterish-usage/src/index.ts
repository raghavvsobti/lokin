import { requireOptionalNativeModule } from 'expo-modules-core';

export type AppUse = { pkg: string; label: string; category: string; ms: number; opens: number; self: boolean };

type Native = {
  hasAccess(): boolean;
  openAccessSettings(): Promise<boolean>;
  usageBetween(startMs: number, endMs: number): Promise<AppUse[]>;
};

/** Null on web, in tests and in any build without the module. */
export const BetterishUsage = requireOptionalNativeModule<Native>('BetterishUsage');
