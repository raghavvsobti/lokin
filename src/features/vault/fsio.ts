/**
 * The vault's own file door. Encrypted files live in `documentDirectory/media/vault/` so erase and the
 * media sweep see them, and decrypted copies for other apps live in `cacheDirectory/vault-tmp/`.
 * Only this file imports the file system inside the vault feature.
 */
// This is the vault's byte level file door, like media-fs.ts for media (D20).
// eslint-disable-next-line no-restricted-imports
import { Directory, File, Paths } from 'expo-file-system';

import { newKey } from './crypto';

/** Relative path of the encrypted file of one document. */
export const vaultPath = (docId: string): string => `media/vault/${docId}.lkv`;

const at = (path: string): File => new File(Paths.document, path);

/** Write bytes at a path under the document folder, making folders. */
export async function writeBytes(path: string, bytes: Uint8Array): Promise<void> {
  const f = at(path);
  f.parentDirectory.create({ intermediates: true, idempotent: true });
  if (!f.exists) f.create();
  f.write(bytes);
}

/** Read a stored file, or null when it is not there. */
export async function readBytes(path: string): Promise<Uint8Array | null> {
  const f = at(path);
  return f.exists ? f.bytes() : null;
}

/** True when the stored file exists. */
export const hasFile = async (path: string): Promise<boolean> => at(path).exists;

/** Delete a stored file. A file that is already gone is fine. */
export async function removeFile(path: string): Promise<void> {
  const f = at(path);
  if (f.exists) f.delete();
}

/** Overwrite a stored file once with random bytes, then delete it. Best effort on flash storage. */
export async function shred(path: string): Promise<void> {
  const f = at(path);
  if (!f.exists) return;
  try {
    const size = f.size;
    const noise = new Uint8Array(size);
    for (let i = 0; i < size; i += 1024) noise.set(newKey().subarray(0, Math.min(32, size - i)), i);
    f.write(noise);
  } finally {
    f.delete();
  }
}

/** Read any file by uri: a scan, a picked file, a cache copy. */
export async function readUri(uri: string): Promise<Uint8Array> {
  return new File(uri).bytes();
}

/** Size of a file by uri, 0 when missing. */
export function sizeOfUri(uri: string): number {
  const f = new File(uri);
  return f.exists ? f.size : 0;
}

/** Delete a plain source file after it was encrypted. */
export async function deleteUri(uri: string): Promise<void> {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // The picker may already have removed it.
  }
}

const tmpDir = () => new Directory(Paths.cache, 'vault-tmp');

/** Write a decrypted copy into the vault temp folder and return its uri. */
export async function tmpWrite(bytes: Uint8Array, ext: string): Promise<string> {
  const dir = tmpDir();
  dir.create({ intermediates: true, idempotent: true });
  const name = `${Array.from(newKey().subarray(0, 8), (b) => b.toString(16).padStart(2, '0')).join('')}.${ext.replace(/[^a-z0-9]/gi, '') || 'bin'}`;
  const f = new File(dir, name);
  f.create();
  f.write(bytes);
  return f.uri;
}

/** Names of the files in the vault temp folder. */
export function tmpList(): string[] {
  const dir = tmpDir();
  return dir.exists ? dir.list().map((e) => e.uri) : [];
}

/** Empty the vault temp folder. Runs on lock, on viewer close and at every app start. */
export function tmpClear(): void {
  const dir = tmpDir();
  if (dir.exists) dir.delete();
}
