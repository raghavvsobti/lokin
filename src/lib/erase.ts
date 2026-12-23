import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { pick } from './deep';
import { backend } from './media-fs';
import { wipeMedia } from './media';
import { cancelAll } from './notify/engine';
import { registry } from './registry';
import { empty, useSettings, type SettingsData } from './settings';
import { storage } from './storage';

/** What an erase removed. */
export type EraseReport = { stores: number; notifications: number; files: number };

/** SecureStore keys Betterish owns. SecureStore cannot list keys, so each one is named here. */
const SECURE_KEYS = ['lokin.recovery-phrase', 'lokin.ai.keys'];

/** Settings keys that survive an erase with `keepIdentity`. */
const IDENTITY_KEYS = ['name', 'mode', 'onboarded', 'createdAt', 'homeTz', 'wakeMin'] as const;

/**
 * Wipe everything Betterish saved on this phone (D27): scheduled pings, every store in memory and on
 * disk, media files, secure keys. With `keepIdentity` the name, mode, onboarding flag, create time,
 * home zone and wake time stay. A change made after this never brings old data back.
 */
export async function eraseThisPhone(opts: { keepIdentity?: boolean } = {}): Promise<EraseReport> {
  const keep = opts.keepIdentity ? (pick(useSettings.getState(), IDENTITY_KEYS) as Partial<SettingsData>) : null;
  const notifications = await cancelAll();
  const stores = registry.list().length;
  registry.resetAll();
  const files = (await backend.list()).length;
  await wipeMedia();
  if (Platform.OS !== 'web') await Promise.all(SECURE_KEYS.map((k) => SecureStore.deleteItemAsync(k).catch(() => undefined)));
  await Promise.all((await storage.keys('lokin.')).map((k) => storage.remove(k)));
  await storage.flush();
  if (keep) {
    useSettings.setState({ ...empty(), ...keep });
    await storage.flush();
  }
  return { stores, notifications, files };
}
