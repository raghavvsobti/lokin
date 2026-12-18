import { requireOptionalNativeModule } from 'expo-modules-core';

/** One ring: an alarm at `at`. `url` opens after you answer. `snoozeLeft` 0 hides Snooze. */
export type Ring = { id: string; at: number; title: string; body: string; url: string; vibrate: boolean; snoozeMin: number; snoozeLeft: number };
export type RingStatus = { fullScreen: boolean; exact: boolean };

type Native = {
  /** Replace every planned ring. Snoozes already running are kept. */
  setRings(json: string): void;
  status(): RingStatus;
  openFullScreenSettings(): Promise<boolean>;
  /** Ring now, to try the screen. */
  test(title: string): void;
};

/** Null on web, iOS, in tests and in builds without the module. */
export const LokinRing = requireOptionalNativeModule<Native>('LokinRing');
