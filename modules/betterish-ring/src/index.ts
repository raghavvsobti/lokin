import { requireOptionalNativeModule } from 'expo-modules-core';

/** One ring: an alarm at `at`. `url` opens after you answer. `snoozeLeft` 0 hides Snooze. */
export type Ring = { id: string; at: number; title: string; body: string; url: string; vibrate: boolean; snoozeMin: number; snoozeLeft: number; /** What it is for: picks the line and the roasts. */ topic?: string; /** The person's own words, shown in place of a line. */ line?: string; /** A sound of its own: its address on this phone and its name. */ sound?: string; soundName?: string };
/** A sound the phone has. */
export type PhoneSound = { uri: string; name: string; kind: 'alarm' | 'ringtone' | 'notification' };
export type RingStatus = { fullScreen: boolean; exact: boolean };

type Native = {
  /** Replace every planned ring. Snoozes already running are kept. */
  setRings(json: string): void;
  /** How rings look and talk: flame shapes, lines, roasts. Missing in older builds. */
  setStyle?(json: string): void;
  /** The phone's sounds as a JSON list of `PhoneSound`. This and the next three are missing in older builds. */
  sounds?(): Promise<string>;
  /** The notification channel that plays this sound, or null when the phone does not have it. */
  noteChannel?(uri: string, name: string): string | null;
  preview?(uri: string, alarm: boolean): void;
  stopPreview?(): void;
  status(): RingStatus;
  openFullScreenSettings(): Promise<boolean>;
  /** Ring now, to try the screen. */
  test(title: string): void;
};

/** Null on web, iOS, in tests and in builds without the module. */
export const BetterishRing = process.env.EXPO_PUBLIC_BETTERISH_PLAY_STORE === '1'
  ? null : requireOptionalNativeModule<Native>('BetterishRing');
