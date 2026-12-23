/**
 * Vault cryptography. AES-256-GCM through @noble/ciphers (audited, pure JS, runs the same in
 * Hermes, Node and the tests). Nothing here is hand rolled: this file only frames the chunks.
 *
 * Threat model.
 * Protected against: (a) a lost or stolen phone read by file extraction or a rooted device while
 * the vault is locked, (b) adb backup and cloud backup copies, (c) other apps reading shared or cache
 * storage, (d) forensic dumps of AsyncStorage.
 * Not protected against: malware with root at runtime while the vault is unlocked, a user who hands
 * over an unlocked phone, accessibility services that read the screen.
 * Limits of P1 key handling: the key sits in the Keystore with `requireAuthentication: false`, so the
 * fingerprint prompt is an app check, not a key check. Root running as Betterish can ask the Keystore to
 * unwrap it. Copied files and backups alone cannot. The P4 hardening switch closes this.
 *
 * Nonces. Files: 8 random bytes per file plus a 4 byte chunk counter, so chunks of one file never
 * share a nonce and two files collide only by a 64 bit random match (birthday bound about 2^32
 * files under one key). The list blob: 12 fresh random bytes per write. GCM's own block counter sits
 * in the 4 bytes after the 12 byte nonce, so it never overlaps the chunk counter.
 *
 * Losing the key (a reset Keystore) makes every file unreadable by design. `loadKey` then refuses
 * to make a new key over the old list, and the Vault offers "Start a new vault" after a confirm.
 * There is no encrypted export yet (P3), so the copy on the Vault screen says a new phone starts empty.
 *
 * File format `LKV1`: magic, version byte, 8 byte random nonce prefix, then chunks of up to 64 KiB
 * of plaintext. Each chunk is `index (4 bytes) || ciphertext || 16 byte tag`. The chunk nonce is
 * `prefix (8) || counter (4)`. The additional data is `docId || index || isLast`, so a reordered,
 * truncated or swapped chunk (or a file moved to another document) fails its tag check.
 */
import { gcm } from '@noble/ciphers/aes.js';
import * as Crypto from 'expo-crypto';

const MAGIC = [0x4c, 0x4b, 0x56, 0x31]; // "LKV1"
const VERSION = 1;
const HEADER = MAGIC.length + 1 + 8;
export const CHUNK = 64 * 1024;
const TAG = 16;
const IDX = 4;

/** A file or blob that could not be opened. Never carries content. */
export class VaultCryptoError extends Error {
  constructor(readonly code: 'tag' | 'format' | 'truncated' | 'key') {
    super(`VAULT_CRYPTO_${code}`);
  }
}

const utf8 = new TextEncoder();
const randomBytes = (n: number): Uint8Array => new Uint8Array(Crypto.getRandomBytes(n));

/** A new random 256 bit key. */
export const newKey = (): Uint8Array => randomBytes(32);

/** Overwrite a key in memory. */
export function zero(key: Uint8Array | null | undefined): void {
  key?.fill(0);
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Bytes to base64. */
export function toBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < bytes.length ? B64[n & 63] : '=');
  }
  return out;
}

/** Base64 to bytes. */
export function fromBase64(text: string): Uint8Array {
  const clean = text.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const n = [0, 1, 2, 3].reduce((acc, k) => (acc << 6) | (i + k < clean.length ? B64.indexOf(clean[i + k]) : 0), 0);
    if (o < out.length) out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return out;
}

const u32 = (n: number): Uint8Array => new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const readU32 = (b: Uint8Array, at: number): number => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;

function aad(docId: string, index: number, last: boolean): Uint8Array {
  const id = utf8.encode(docId);
  const out = new Uint8Array(id.length + IDX + 1);
  out.set(id);
  out.set(u32(index), id.length);
  out[out.length - 1] = last ? 1 : 0;
  return out;
}

function nonce(prefix: Uint8Array, index: number): Uint8Array {
  const out = new Uint8Array(12);
  out.set(prefix);
  out.set(u32(index), 8);
  return out;
}

/** Every nonce prefix handed out in this session. A repeat would break GCM, so it throws. */
const prefixes = new Set<string>();

/** Encrypt bytes for one document. Returns the whole `LKV1` file. */
export function encryptFile(plain: Uint8Array, key: Uint8Array, docId: string): Uint8Array {
  let prefix = randomBytes(8);
  for (let i = 0; prefixes.has(toBase64(prefix)); i++) {
    if (i > 8) throw new VaultCryptoError('key');
    prefix = randomBytes(8);
  }
  prefixes.add(toBase64(prefix));
  if (prefixes.size > 50_000) prefixes.clear();
  const count = Math.max(1, Math.ceil(plain.length / CHUNK));
  const out = new Uint8Array(HEADER + count * (IDX + TAG) + plain.length);
  out.set(MAGIC);
  out[MAGIC.length] = VERSION;
  out.set(prefix, MAGIC.length + 1);
  let at = HEADER;
  for (let i = 0; i < count; i++) {
    const part = plain.subarray(i * CHUNK, (i + 1) * CHUNK);
    const sealed = gcm(key, nonce(prefix, i), aad(docId, i, i === count - 1)).encrypt(part);
    out.set(u32(i), at);
    out.set(sealed, at + IDX);
    at += IDX + sealed.length;
  }
  return out;
}

/** Decrypt an `LKV1` file for one document. Throws `VaultCryptoError` on any change to it. */
export function decryptFile(file: Uint8Array, key: Uint8Array, docId: string): Uint8Array {
  if (file.length < HEADER + IDX + TAG || MAGIC.some((m, i) => file[i] !== m) || file[MAGIC.length] !== VERSION) throw new VaultCryptoError('format');
  const prefix = file.subarray(MAGIC.length + 1, HEADER);
  const full = IDX + CHUNK + TAG;
  const parts: Uint8Array[] = [];
  let at = HEADER;
  for (let i = 0; at < file.length; i++) {
    const last = file.length - at <= full;
    const end = last ? file.length : at + full;
    if (end - at < IDX + TAG || readU32(file, at) !== i) throw new VaultCryptoError('truncated');
    try {
      parts.push(gcm(key, nonce(prefix, i), aad(docId, i, last)).decrypt(file.subarray(at + IDX, end)));
    } catch {
      throw new VaultCryptoError('tag');
    }
    at = end;
  }
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Seal a small JSON value with a fresh 12 byte nonce. Output is `nonce || ciphertext || tag`. */
export function sealJson(value: unknown, key: Uint8Array, label: string): Uint8Array {
  const iv = randomBytes(12);
  const sealed = gcm(key, iv, utf8.encode(label)).encrypt(utf8.encode(JSON.stringify(value)));
  const out = new Uint8Array(12 + sealed.length);
  out.set(iv);
  out.set(sealed, 12);
  return out;
}

/** Open what `sealJson` made. Throws `VaultCryptoError('tag')` for a wrong key or a changed blob. */
export function openJson<T>(blob: Uint8Array, key: Uint8Array, label: string): T {
  if (blob.length < 12 + TAG) throw new VaultCryptoError('format');
  try {
    return JSON.parse(new TextDecoder().decode(gcm(key, blob.subarray(0, 12), utf8.encode(label)).decrypt(blob.subarray(12)))) as T;
  } catch {
    throw new VaultCryptoError('tag');
  }
}

/** The nonce prefix of a file, for tests that check nonces never repeat. */
export const noncePrefixOf = (file: Uint8Array): string => toBase64(file.subarray(MAGIC.length + 1, HEADER));
