import { requireOptionalNativeModule } from 'expo-modules-core';

/** One ring: an alarm at `at`. `url` opens after you answer. `snoozeLeft` 0 hides Snooze. */
export type Ring = { id: string; at: number; title: string; body: string; url: string; vibrate: boolean; snoozeMin: number; snoozeLeft: number; /** What it is for: picks the line and the roasts. */ topic?: string; /** The person's own words, shown in place of a line. */ line?: string };
export type RingStatus = { fullScreen: boolean; exact: boolean };

type Native = {
  /** Replace every planned ring. Snoozes already running are kept. */
  setRings(json: string): void;
  /** How rings look and talk: flame shapes, lines, roasts. Missing in older builds. */
  setStyle?(json: string): void;
  status(): RingStatus;
  openFullScreenSettings(): Promise<boolean>;
  /** Ring now, to try the screen. */
  test(title: string): void;
};

/** Null on web, iOS, in tests and in builds without the module. */
export const BetterishRing = requireOptionalNativeModule<Native>('BetterishRing');
