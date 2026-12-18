import { requireOptionalNativeModule, type EventSubscription } from 'expo-modules-core';

type Native = {
  /** Photos lokin was opened with from another app's Share menu, as file uris in lokin's cache. Read once. */
  take(): string[];
  addListener(event: 'share', fn: (e: { uris: string[] }) => void): EventSubscription;
};

/** Null on web, iOS, in tests and in any build without the module. */
export const LokinShare = requireOptionalNativeModule<Native>('LokinShare');
