import { requireOptionalNativeModule } from 'expo-modules-core';

type Native = {
  /** True once "Betterish Scroll lock" is switched on in Settings, Accessibility. */
  isOn(): boolean;
  /** The settings as JSON: `{ on, limit, counter, apps: [{ pkg, name, ids }] }`. The service picks them up at once. */
  setConfig(json: string): void;
  /** Counts as JSON: `{ day, days: { [day]: { [pkg]: count } } }`. */
  read(): string;
  /** Try-it-out actions: `streak0`, `streakNew`, `today`. Missing in builds from before they were added. */
  test?(action: string): void;
  /** Gives up the accessibility permission. False when the service was not running. Missing in older builds. */
  turnOff?(): boolean;
  openAccessibility(): Promise<boolean>;
  openAppInfo(): Promise<boolean>;
};

/** Null on web, on iPhone, in tests and in any build from before Scroll lock. */
export const BetterishScroll = process.env.EXPO_PUBLIC_BETTERISH_PLAY_STORE === '1'
  ? null : requireOptionalNativeModule<Native>('BetterishScroll');
