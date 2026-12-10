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

/**
 * The vault key. Makes one only when nothing was ever encrypted on this phone. When an encrypted
 * list exists but the key is gone (a reset Keystore, a copied app folder) it returns null and makes
 * nothing, so a new key never replaces the one that list needs. A Keystore read error throws.
 */
export async function loadKey(): Promise<{ key: Uint8Array; fresh: boolean } | null> {
  const saved = await SecureStore.getItemAsync(VK_KEY, { keychainService: 'lokin.vault' });
  if (saved) {
    const key = fromBase64(saved);
    if (key.length !== 32) throw new VaultCryptoError('key');
    return { key, fresh: false };
  }
  if (await hasBlob()) return null;
  const key = newKey();
  await SecureStore.setItemAsync(VK_KEY, toBase64(key), { keychainService: 'lokin.vault', requireAuthentication: false });
  // Read it back: a key that did not stick would make every save unreadable next launch.
  const back = await SecureStore.getItemAsync(VK_KEY, { keychainService: 'lokin.vault' });
  if (back !== toBase64(key)) throw new VaultCryptoError('key');
  return { key, fresh: true };
}

/**
 * Start a new, empty vault after the old one became unreadable. Deletes the encrypted list and the
 * key. The caller removes the files and index. Only after the user confirmed.
 */
export async function forgetVault(): Promise<void> {
  await storage.remove(BLOB_KEY);
  await storage.flush();
  await SecureStore.deleteItemAsync(VK_KEY, { keychainService: 'lokin.vault' });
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
