/**
 * The device side of `media.ts`: every path here is relative to the app document folder
 * (`media/<feature>/<id>.<ext>`). `media-fs.web.ts` swaps in IndexedDB on the web export.
 */
// This file is the device half of media.ts, so it is allowed the import (D20). F13 can add it to the allow list.
// eslint-disable-next-line no-restricted-imports
import { Directory, File, Paths } from 'expo-file-system';

/** One stored file. */
export type FsEntry = { path: string; bytes: number };

/** What `media.ts` needs from the file system. */
export type MediaBackend = {
  /** Free space for new files, in bytes. */
  freeBytes(): Promise<number>;
  /** Size of a source file picked by the system. Throws when it cannot be read. */
  sizeOf(uri: string): Promise<number>;
  /** Copies or moves a source into the media folder. Returns the stored size. */
  put(from: string, path: string, how: 'copy' | 'move'): Promise<number>;
  /** Moves a stored file to another stored path. */
  move(from: string, to: string): Promise<void>;
  /** Removes a file. A missing file is fine. */
  remove(path: string): Promise<void>;
  /** Removes a folder and everything in it. A missing folder is fine. */
  removeDir(path: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  writeText(path: string, text: string): Promise<void>;
  readText(path: string): Promise<string | null>;
  /** Every file under `media/`, folders walked. */
  list(): Promise<FsEntry[]>;
  /** The URI an image or player can load. Empty while a web blob is not loaded yet. */
  uri(path: string): string;
  /** Deletes a picker or manipulator leftover when it sits in the app cache. */
  discardSource(uri: string): Promise<void>;
  /** The raw bytes of a stored file, for cloud sync. Null when there is nothing at that path. */
  readBytes(path: string): Promise<Uint8Array | null>;
  /** Writes bytes straight to a path, for cloud sync pulling in a file another device made. */
  putBytes(path: string, bytes: Uint8Array, mime: string): Promise<void>;
};

const trimSlash = (s: string) => s.replace(/\/+$/, '');
const at = (path: string) => new File(Paths.document, path);

async function ensureParent(f: File): Promise<void> {
  f.parentDirectory.create({ intermediates: true, idempotent: true });
}

function walk(dir: Directory, root: string, out: FsEntry[]): void {
  for (const e of dir.list()) {
    if (e instanceof Directory) walk(e, root, out);
    else out.push({ path: e.uri.slice(root.length), bytes: e.size });
  }
}

/** Files in the app document folder, through the SDK 58 `File` and `Directory` classes. */
export const backend: MediaBackend = {
  freeBytes: async () => Paths.availableDiskSpace,
  async sizeOf(uri) {
    const f = new File(uri);
    if (!f.exists) throw new Error('MEDIA_MISSING');
    return f.size;
  },
  async put(from, path, how) {
    const dest = at(path);
    await ensureParent(dest);
    const src = new File(from);
    if (how === 'move') await src.move(dest);
    else await src.copy(dest);
    return dest.size;
  },
  async move(from, to) {
    const dest = at(to);
    await ensureParent(dest);
    await at(from).move(dest);
  },
  async remove(path) {
    const f = at(path);
    if (f.exists) f.delete();
  },
  async removeDir(path) {
    const d = new Directory(Paths.document, path);
    if (d.exists) d.delete();
  },
  exists: async (path) => at(path).exists,
  async writeText(path, text) {
    const f = at(path);
    await ensureParent(f);
    if (!f.exists) f.create();
    f.write(text);
  },
  async readText(path) {
    const f = at(path);
    return f.exists ? f.text() : null;
  },
  async list() {
    const out: FsEntry[] = [];
    const dir = new Directory(Paths.document, 'media');
    if (dir.exists) walk(dir, `${trimSlash(Paths.document.uri)}/`, out);
    return out;
  },
  uri: (path) => at(path).uri,
  async discardSource(uri) {
    if (!uri.startsWith(trimSlash(Paths.cache.uri))) return;
    const f = new File(uri);
    if (f.exists) f.delete();
  },
  async readBytes(path) {
    const f = at(path);
    return f.exists ? f.bytes() : null;
  },
  async putBytes(path, bytes, _mime) {
    const f = at(path);
    await ensureParent(f);
    if (!f.exists) f.create();
    await f.write(bytes);
  },
};
