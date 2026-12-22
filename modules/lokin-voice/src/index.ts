import { requireOptionalNativeModule } from 'expo-modules-core';

type Native = {
  /** True when the phone has a speech screen. */
  canListen(): boolean;
  /** Opens the phone's speech screen. The words heard, or null. */
  listen(lang: string, prompt: string): Promise<string | null>;
  /** Read aloud with the phone's voice. Cuts off what it was saying. */
  speak(text: string, lang: string): void;
  hush(): void;
};

/** Null on web, on iPhone, in tests and in builds from before lokinAi. */
export const LokinVoice = requireOptionalNativeModule<Native>('LokinVoice');
