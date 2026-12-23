import { requireOptionalNativeModule } from 'expo-modules-core';

export type NativeVoice = { id: string; lang: string; net: boolean };

type Native = {
  /** True when the phone has a speech screen. */
  canListen(): boolean;
  /** Opens the phone's speech screen. The words heard, or null. */
  listen(lang: string, prompt: string): Promise<string | null>;
  /** English and Hindi voices on this phone. Missing in the first build with Flick. */
  voices?(): Promise<NativeVoice[]>;
  /** Read aloud. `voice` is an id from `voices`, or '' for the phone's usual one. Cuts off what it was saying. */
  speak(text: string, lang: string, voice?: string, rate?: number, pitch?: number): void;
  hush(): void;
  /** `speaking` fires with `{ on }` when reading starts and stops. */
  addListener?(name: 'speaking', fn: (e: { on: boolean }) => void): { remove(): void };
  /** The second home screen icon that opens straight into Flick. */
  iconOn?(): boolean;
  setIcon?(on: boolean): void;
  isAssistant?(): boolean;
  openAssistSettings?(): Promise<boolean>;
};

/** Null on web, on iPhone, in tests and in builds from before Flick. */
export const BetterishVoice = requireOptionalNativeModule<Native>('BetterishVoice');
