/**
 * Keys and the encrypted document list. The vault key `VK` is 32 random bytes kept in the Android
 * Keystore through expo-secure-store. It is read when the vault unlocks and zeroed when it locks.
 * Names, routes and file details live in one AES-GCM blob in storage, never as JSON.
 */
import * as SecureStore from 'expo-secure-store';

import { storage } from '@/lib/storage';
import { fromBase64, newKey, openJson, sealJson, toBase64, VaultCryptoError } from './crypto';
import type { VaultDoc } from './types';

export const VK_KEY = 'lokin.vault.vk';
export const BLOB_KEY = 'lokin.vault.secure';
const LABEL = 'lokin.vault.docs.v2';

/** The vault key. Makes one on first use. `fresh` is true when this call made it. */
export async function loadKey(): Promise<{ key: Uint8Array; fresh: boolean }> {
  const saved = await SecureStore.getItemAsync(VK_KEY, { keychainService: 'lokin.vault' });
  if (saved) return { key: fromBase64(saved), fresh: false };
  const key = newKey();
  await SecureStore.setItemAsync(VK_KEY, toBase64(key), { keychainService: 'lokin.vault', requireAuthentication: false });
  return { key, fresh: true };
}

export type Loaded = { ok: true; docs: VaultDoc[] } | { ok: false; reason: 'unreadable' };

/** Decrypt the document list. No blob yet is an empty list. A wrong key or a changed blob is `unreadable`. */
export async function loadDocs(key: Uint8Array): Promise<Loaded> {
  const raw = await storage.get(BLOB_KEY);
  if (raw === null) return { ok: true, docs: [] };
  try {
    const data = openJson<{ version: 2; docs: VaultDoc[] }>(fromBase64(raw), key, LABEL);
    return { ok: true, docs: data.docs };
  } catch (e) {
    if (e instanceof VaultCryptoError) return { ok: false, reason: 'unreadable' };
    throw e;
  }
}

/** Encrypt and store the whole document list, and make sure it reached the disk. */
export async function saveDocs(key: Uint8Array, docs: readonly VaultDoc[]): Promise<void> {
  await storage.set(BLOB_KEY, toBase64(sealJson({ version: 2, docs }, key, LABEL)));
  await storage.flush();
}

/** True when an encrypted list is already stored. */
export async function hasBlob(): Promise<boolean> {
  return (await storage.get(BLOB_KEY)) !== null;
}
