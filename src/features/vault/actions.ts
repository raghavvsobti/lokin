/** Everything that changes vault documents. Callers pass the key they got from `vaultKey()`. */
import * as Sharing from 'expo-sharing';

import { newId } from '@/lib/id';
import { reconcile } from '@/lib/notify';
import { now, type Day, type Min } from '@/lib/time';
import { create, touch } from '@/lib/record';
import { decryptFile, encryptFile, toBase64, VaultCryptoError } from './crypto';
import { useVaultDocs } from './docs';
import { deleteUri, readBytes, readUri, removeFile, shred, sizeOfUri, tmpClear, tmpWrite, vaultPath, writeBytes } from './fsio';
import { saveDocs } from './secure';
import { isSeedId, useVault } from './store';
import type { LegacyDoc } from './legacy';
import type { DocType, RemindKey, VaultDoc, VaultFile, VaultIndexEntry } from './types';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

/** A file the user brought, not yet in the vault. `uri` points at a scan or a picked copy. */
export type PlainSource = { uri: string; name: string; mime: string };

export type SaveInput = {
  /** Set to edit. */
  id?: string;
  name: string;
  type: DocType;
  expires: Day | null;
  dayKnown?: boolean;
  time: Min | null;
  remind: RemindKey;
  car: boolean;
  route: { from: string; to: string } | null;
  /** A new file to encrypt. Leave out to keep the file the document has. */
  source?: PlainSource | null;
  /** True to drop the existing file. */
  removeFile?: boolean;
};

export type SaveResult = { ok: true; id: string; reminder: boolean } | { ok: false; error: 'locked' | 'save' };

const entryOf = (d: VaultDoc, prev?: VaultIndexEntry): VaultIndexEntry => {
  const show = useVault.getState().settings.showNamesInAlerts;
  const base = prev ?? create<VaultIndexEntry>({ id: d.id, type: d.type, expires: d.expires, remind: d.remind, car: d.car, dismissedAt: null, blob: null }, d.createdAt);
  const changedDate = prev && prev.expires !== d.expires;
  return {
    ...touch(base, { type: d.type, expires: d.expires, remind: d.remind, car: d.car, dismissedAt: changedDate ? null : prev?.dismissedAt ?? null, blob: d.file ? { path: d.file.path, bytes: d.file.bytes } : null, ...(show ? { name: d.name } : { name: undefined }) }),
  };
};

const persistable = (docs: readonly VaultDoc[]) => docs.filter((d) => !isSeedId(d.id));

async function reminders(): Promise<boolean> {
  try {
    const r = await reconcile('vault');
    return !r.problems.includes('schedule-failed');
  } catch {
    return false;
  }
}

/**
 * Save or edit one document. Order: encrypt the file, write the encrypted list, then the plain index.
 * Any failure removes what was written and leaves the vault as it was.
 */
export async function saveDoc(input: SaveInput, key: Uint8Array | null): Promise<SaveResult> {
  if (!key) return { ok: false, error: 'locked' };
  const before = useVaultDocs.getState().docs;
  const old = input.id ? before.find((d) => d.id === input.id) : undefined;
  const id = input.id ?? newId();
  let written: string | null = null;
  try {
    let file: VaultFile | null = input.removeFile ? null : old?.file ?? null;
    if (input.source) {
      if (sizeOfUri(input.source.uri) > MAX_FILE_BYTES) return { ok: false, error: 'save' };
      const bytes = await readUri(input.source.uri);
      const path = vaultPath(newId());
      const sealed = encryptFile(bytes, key, id);
      await writeBytes(path, sealed);
      written = path;
      // Verify before the plain file goes: the file must open again.
      if (decryptFile(sealed, key, id).length !== bytes.length) throw new VaultCryptoError('format');
      file = { path, name: input.source.name, mime: input.source.mime, bytes: sealed.length, pages: null };
    }
    const at = now();
    const doc: VaultDoc = {
      id, name: input.name.trim(), type: input.type, expires: input.expires, dayKnown: input.dayKnown ?? true, time: input.type === 'Ticket' ? input.time : null,
      remind: input.remind, file, car: input.car, route: input.type === 'Ticket' ? input.route : null, createdAt: old?.createdAt ?? at, updatedAt: at,
    };
    const next = old ? before.map((d) => (d.id === id ? doc : d)) : [...before, doc];
    await saveDocs(key, persistable(next));
    useVaultDocs.getState().set(next);
    useVault.getState().putIndex(entryOf(doc, useVault.getState().docs.find((e) => e.id === id)));
    if (old?.file && (input.source || input.removeFile) && old.file.path !== file?.path) await removeFile(old.file.path);
    if (input.source) await deleteUri(input.source.uri);
    return { ok: true, id, reminder: await reminders() };
  } catch {
    if (written) await removeFile(written).catch(() => undefined);
    useVaultDocs.getState().set(before);
    return { ok: false, error: 'save' };
  }
}

/** Delete a document for good: overwrite and remove the file, then the entry, then the reminder. */
export async function deleteDoc(id: string, key: Uint8Array | null): Promise<boolean> {
  if (!key) return false;
  const before = useVaultDocs.getState().docs;
  const doc = before.find((d) => d.id === id);
  if (!doc) return false;
  if (doc.file) await shred(doc.file.path);
  const next = before.filter((d) => d.id !== id);
  await saveDocs(key, persistable(next));
  useVaultDocs.getState().set(next);
  useVault.getState().dropIndex(id);
  await reminders();
  return true;
}

/** Decrypted bytes of a document's file. Throws `VaultCryptoError` for a damaged file. */
export async function readDocFile(doc: VaultDoc, key: Uint8Array): Promise<Uint8Array | null> {
  if (!doc.file) return null;
  const blob = await readBytes(doc.file.path);
  if (!blob) throw new VaultCryptoError('format');
  return decryptFile(blob, key, doc.id);
}

/** An image as a data uri, for the in-screen viewer. Nothing is written to disk. */
export async function imageUri(doc: VaultDoc, key: Uint8Array): Promise<string | null> {
  const bytes = await readDocFile(doc, key);
  return bytes ? `data:${doc.file!.mime};base64,${toBase64(bytes)}` : null;
}

/** Decrypt to the temp folder and hand the file to another app. The copy is deleted straight after. */
export async function openElsewhere(doc: VaultDoc, key: Uint8Array): Promise<void> {
  const bytes = await readDocFile(doc, key);
  if (!bytes) return;
  try {
    const uri = await tmpWrite(bytes, doc.file!.mime === 'application/pdf' ? 'pdf' : doc.file!.name.split('.').pop() ?? 'bin');
    await Sharing.shareAsync(uri, { mimeType: doc.file!.mime, dialogTitle: 'Open with' });
  } finally {
    tmpClear();
  }
}

/** Encrypt the documents an older build kept in plain JSON, then delete the plain copies. Runs once. */
export async function adoptLegacy(key: Uint8Array): Promise<void> {
  const legacy = useVault.getState().legacy;
  if (!legacy.length) return;
  const have = useVaultDocs.getState().docs;
  const added: VaultDoc[] = [];
  const index = useVault.getState().docs;
  for (const d of legacy as LegacyDoc[]) {
    if (have.some((x) => x.id === d.id)) continue;
    const at = Date.parse(d.addedAt) || now();
    let file: VaultFile | null = null;
    let fileMissing = false;
    if (d.file) {
      try {
        const bytes = await readUri(d.file.uri);
        const path = vaultPath(newId());
        const sealed = encryptFile(bytes, key, d.id);
        await writeBytes(path, sealed);
        file = { path, name: d.file.name, mime: d.file.mime ?? 'image/jpeg', bytes: sealed.length, pages: null };
        await deleteUri(d.file.uri);
      } catch {
        fileMissing = true;
      }
    }
    const ticketTime = d.type === 'Ticket' && d.expires?.length && d.expires.length > 10 ? Number(d.expires.slice(11, 13)) * 60 + Number(d.expires.slice(14, 16)) : null;
    const e = index.find((x) => x.id === d.id);
    added.push({
      id: d.id, name: d.name, type: d.type, expires: e?.expires ?? null, dayKnown: true, time: ticketTime, remind: e?.remind ?? '1m', file, car: !!d.car,
      route: d.route ?? null, fileMissing, createdAt: at, updatedAt: at,
    });
  }
  const next = [...have, ...added];
  await saveDocs(key, persistable(next));
  useVaultDocs.getState().set(next);
  for (const d of added) {
    const e = useVault.getState().docs.find((x) => x.id === d.id);
    if (e && d.file) useVault.getState().putIndex({ ...e, blob: { path: d.file.path, bytes: d.file.bytes } });
  }
  useVault.getState().clearLegacy();
}
