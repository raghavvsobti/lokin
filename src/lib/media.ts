/**
 * Photos, videos, audio and files the user brings in (D20). Files live in `documentDirectory/media/<feature>/`
 * (never the cache), stores keep a `MediaRef` with a relative path, and nothing here uploads anything.
 * Write order is file first, record second, so call `sweepMedia` at launch or when no form is open.
 */
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { newId, type Id } from './id';
import { backend } from './media-fs';
import { registry } from './registry';
import { now, type Ms } from './time';

/** What a store keeps for one stored file. */
export type MediaKind = 'photo' | 'video' | 'audio' | 'file';
export type MediaRef = {
  id: Id;
  /** Relative: `media/<feature>/<id>.<ext>`, or `media/tmp/<draftId>/<id>.<ext>` before commit. */
  path: string;
  kind: MediaKind;
  mime: string;
  bytes: number;
  w?: number;
  h?: number;
  secs?: number;
  /** Length of a video in milliseconds, from the picker. */
  durationMs?: number;
  /** Original file name, never logged. */
  name?: string;
  createdAt: Ms;
};
/** Why an import did not happen. */
export type MediaFail = 'cancelled' | 'denied' | 'blocked' | 'too-big' | 'no-space' | 'unsupported' | 'io';
/** The result of anything that can be refused or cancelled. */
export type MediaResult<T> = { ok: true; value: T } | { ok: false; reason: MediaFail };
type Opts = { feature: string; draftId?: string };
/** `square` asks the system picker for a 1:1 crop (used for faces). */
type Crop = { crop?: 'square' };

const MB = 1024 * 1024;
const LIMITS: Record<MediaKind, number> = { photo: 25 * MB, video: 200 * MB, audio: 500 * MB, file: 50 * MB };
const SPARE_BYTES = 50 * MB;
const LONG_EDGE = 1600;
const DRAFT_MAX_AGE = 24 * 3_600_000;
const SIDECAR = 'draft.json';

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', gif: 'image/gif',
  mp4: 'video/mp4', m4v: 'video/x-m4v', mov: 'video/quicktime', webm: 'video/webm', '3gp': 'video/3gpp',
  m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac', ogg: 'audio/ogg', flac: 'audio/flac',
  pdf: 'application/pdf', txt: 'text/plain', csv: 'text/csv', json: 'application/json', zip: 'application/zip',
  doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

class Refuse extends Error {
  constructor(readonly reason: MediaFail) {
    super(reason);
  }
}

const ok = <T>(value: T): MediaResult<T> => ({ ok: true, value });
const fail = (reason: MediaFail): MediaResult<never> => ({ ok: false, reason });

/** Maps anything thrown inside an import to a result, keeping refusals as they are. */
async function attempt<T>(run: () => Promise<T>): Promise<MediaResult<T>> {
  try {
    return ok(await run());
  } catch (e) {
    return fail(e instanceof Refuse ? e.reason : 'io');
  }
}

const SAFE = /^[A-Za-z0-9_-]+$/;
function segment(s: string): string {
  if (!SAFE.test(s)) throw new Refuse('io');
  return s;
}

const extOf = (name: string | undefined): string => {
  const m = /\.([A-Za-z0-9]{1,8})$/.exec(name ?? '');
  return m ? m[1].toLowerCase() : 'bin';
};

const mimeMatches = (mime: string, types: readonly string[]) =>
  types.length === 0 || types.some((t) => t === '*/*' || t === mime || (t.endsWith('/*') && mime.startsWith(t.slice(0, -1))));

// --- drafts --------------------------------------------------------------------------------

type DraftItem = { ref: MediaRef; feature: string };
type Draft = { createdAt: Ms; items: DraftItem[] };

const draftDir = (draftId: string) => `media/tmp/${segment(draftId)}`;
let draftQueue: Promise<unknown> = Promise.resolve();
/** Draft sidecars are read, changed and written back, so one at a time. */
const serialDrafts = <T>(run: () => Promise<T>): Promise<T> => {
  const next = draftQueue.then(run, run);
  draftQueue = next.catch(() => undefined);
  return next;
};

async function readDraft(draftId: string): Promise<Draft | null> {
  try {
    const text = await backend.readText(`${draftDir(draftId)}/${SIDECAR}`);
    return text ? (JSON.parse(text) as Draft) : null;
  } catch {
    return null;
  }
}

const writeDraft = (draftId: string, d: Draft) => backend.writeText(`${draftDir(draftId)}/${SIDECAR}`, JSON.stringify(d));

// --- import --------------------------------------------------------------------------------

type Hint = { size?: number; name?: string; w?: number; h?: number; durationMs?: number };

async function processPhoto(uri: string, hint: Hint): Promise<{ uri: string; w: number; h: number }> {
  const ctx = ImageManipulator.manipulate(uri);
  let w = hint.w;
  let h = hint.h;
  if (!w || !h) {
    const probe = await ctx.renderAsync();
    w = probe.width;
    h = probe.height;
  }
  if (Math.max(w, h) > LONG_EDGE) ctx.resize(w >= h ? { width: LONG_EDGE } : { height: LONG_EDGE });
  const saved = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });
  return { uri: saved.uri, w: saved.width, h: saved.height };
}

async function importOne(uri: string, o: Opts & { kind: MediaKind; mime?: string }, hint: Hint = {}): Promise<MediaRef> {
  const feature = segment(o.feature);
  const dir = o.draftId ? draftDir(o.draftId) : `media/${feature}`;
  const mimeIn = o.mime ?? MIME_BY_EXT[extOf(hint.name ?? uri)] ?? 'application/octet-stream';
  if (o.kind === 'photo' && o.mime && !o.mime.startsWith('image/')) throw new Refuse('unsupported');
  if (o.kind === 'video' && o.mime && !o.mime.startsWith('video/')) throw new Refuse('unsupported');
  const size = hint.size ?? (await backend.sizeOf(uri));
  if (size > LIMITS[o.kind]) throw new Refuse('too-big');
  if ((await backend.freeBytes()) < size + SPARE_BYTES) throw new Refuse('no-space');

  const id = newId();
  let source = uri;
  let w: number | undefined;
  let h: number | undefined;
  if (o.kind === 'photo') ({ uri: source, w, h } = await processPhoto(uri, hint));
  else if (o.kind === 'video') ({ w, h } = hint);
  const ext = o.kind === 'photo' ? 'jpg' : o.kind === 'video' && extOf(hint.name ?? uri) === 'bin' ? 'mp4' : extOf(hint.name ?? uri);
  const path = `${dir}/${id}.${ext}`;
  const bytes = await backend.put(source, path, o.kind === 'photo' ? 'move' : 'copy');
  await backend.discardSource(uri);
  const ref: MediaRef = {
    id, path, kind: o.kind, mime: o.kind === 'photo' ? 'image/jpeg' : mimeIn, bytes, createdAt: now(),
    ...(w ? { w, h } : {}), ...(o.kind === 'video' && hint.durationMs ? { durationMs: hint.durationMs } : {}),
    ...(hint.name ? { name: hint.name } : {}),
  };
  if (o.draftId) {
    const draftId = o.draftId;
    await serialDrafts(async () => {
      const draft = (await readDraft(draftId)) ?? { createdAt: ref.createdAt, items: [] };
      await writeDraft(draftId, { ...draft, items: [...draft.items, { ref, feature }] });
    });
  }
  return ref;
}

/** Imports several, all or nothing: one failure removes the files already stored. */
async function importAll(items: { uri: string; hint: Hint }[], o: Opts & { kind: MediaKind; mime?: string }): Promise<MediaResult<MediaRef[]>> {
  const done: MediaRef[] = [];
  const result = await attempt(async () => {
    for (const it of items) done.push(await importOne(it.uri, o, it.hint));
    return done;
  });
  if (!result.ok) await removeMedia(done);
  return result;
}

type Launched = { ok: true; assets: ImagePicker.ImagePickerAsset[] } | { ok: false; reason: MediaFail };

/** Opens the system picker. A refusal of the photo permission is `denied`, any other failure `io`. */
async function launchPhotos(max: number, o: Crop & { videos?: boolean } = {}): Promise<Launched> {
  try {
    const square = o.crop === 'square';
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: o.videos ? ['images', 'videos'] : ['images'], allowsMultipleSelection: max > 1 && !square, selectionLimit: square ? 1 : max, quality: 1,
      ...(square ? { allowsEditing: true, aspect: [1, 1] as [number, number] } : {}),
    });
    return picked.canceled ? { ok: false, reason: 'cancelled' } : { ok: true, assets: picked.assets };
  } catch (e) {
    return { ok: false, reason: /permission|denied/i.test(String((e as Error)?.message ?? e)) ? 'denied' : 'io' };
  }
}

const photoHint = (a: ImagePicker.ImagePickerAsset): { uri: string; hint: Hint } =>
  ({ uri: a.uri, hint: { size: a.fileSize, name: a.fileName ?? undefined, w: a.width, h: a.height } });

const isVideo = (a: ImagePicker.ImagePickerAsset) => a.type === 'video' || !!a.mimeType?.startsWith('video/');
const mediaItem = (a: ImagePicker.ImagePickerAsset) => {
  const item = photoHint(a);
  return isVideo(a)
    ? { ...item, kind: 'video' as const, mime: a.mimeType ?? undefined, hint: { ...item.hint, durationMs: a.duration ?? undefined } }
    : { ...item, kind: 'photo' as const, mime: undefined };
};

/** Opens the system photo picker (no storage permission) and stores the picks as 1,600 px JPEGs. All or nothing. */
export async function pickPhotos(o: Opts & Crop & { max?: number }): Promise<MediaResult<MediaRef[]>> {
  const launched = await launchPhotos(o.max ?? 1, o);
  if (!launched.ok) return fail(launched.reason);
  return importAll(launched.assets.map(photoHint), { ...o, kind: 'photo' });
}

/** The picks that were stored, and how many could not be. At least one was stored when `ok` is true. */
export type PhotoPick = { ok: true; value: MediaRef[]; failed: number; picked: number } | { ok: false; reason: MediaFail };

/** Like `pickPhotos`, but a photo that cannot be stored does not stop the others. */
export async function pickPhotosSome(o: Opts & { max?: number }): Promise<PhotoPick> {
  const launched = await launchPhotos(o.max ?? 1);
  if (!launched.ok) return { ok: false, reason: launched.reason };
  const stored: MediaRef[] = [];
  let first: MediaFail = 'io';
  for (const it of launched.assets.map(photoHint)) {
    const r = await attempt(() => importOne(it.uri, { ...o, kind: 'photo' }, it.hint));
    if (r.ok) stored.push(r.value); else first = r.reason;
  }
  if (stored.length === 0) return { ok: false, reason: first };
  return { ok: true, value: stored, failed: launched.assets.length - stored.length, picked: launched.assets.length };
}

/**
 * Opens the system picker for photos and videos together. Photos become 1,600 px JPEGs, videos are copied
 * as they are (up to 200 MB each). All or nothing: one failure removes what was already stored.
 */
export async function pickMedia(o: Opts & { max?: number }): Promise<MediaResult<MediaRef[]>> {
  const launched = await launchPhotos(o.max ?? 10, { videos: true });
  if (!launched.ok) return fail(launched.reason);
  const done: MediaRef[] = [];
  const result = await attempt(async () => {
    for (const it of launched.assets.map(mediaItem)) done.push(await importOne(it.uri, { ...o, kind: it.kind, mime: it.mime }, it.hint));
    return done;
  });
  if (!result.ok) await removeMedia(done);
  return result;
}

/** Like `pickMedia`, but a file that cannot be stored does not stop the others. */
export async function pickMediaSome(o: Opts & { max?: number }): Promise<PhotoPick> {
  const launched = await launchPhotos(o.max ?? 10, { videos: true });
  if (!launched.ok) return { ok: false, reason: launched.reason };
  const stored: MediaRef[] = [];
  let first: MediaFail = 'io';
  for (const it of launched.assets.map(mediaItem)) {
    const r = await attempt(() => importOne(it.uri, { ...o, kind: it.kind, mime: it.mime }, it.hint));
    if (r.ok) stored.push(r.value); else first = r.reason;
  }
  if (stored.length === 0) return { ok: false, reason: first };
  return { ok: true, value: stored, failed: launched.assets.length - stored.length, picked: launched.assets.length };
}

/** Asks for the camera, takes one photo and stores it. `crop: 'square'` asks the camera app for a 1:1 crop. */
export async function takePhoto(o: Opts & Crop): Promise<MediaResult<MediaRef>> {
  try {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return fail(perm.canAskAgain ? 'denied' : 'blocked');
    const shot = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'], quality: 1, ...(o.crop === 'square' ? { allowsEditing: true, aspect: [1, 1] as [number, number] } : {}),
    });
    if (shot.canceled) return fail('cancelled');
    const a = shot.assets[0];
    return attempt(() => importOne(a.uri, { ...o, kind: 'photo' }, { size: a.fileSize, name: a.fileName ?? undefined, w: a.width, h: a.height }));
  } catch {
    return fail('io');
  }
}

async function pickDocument(o: Opts, kind: MediaKind, types: string[]): Promise<MediaResult<MediaRef>> {
  let picked: DocumentPicker.DocumentPickerResult;
  try {
    picked = await DocumentPicker.getDocumentAsync({ type: types, copyToCacheDirectory: true, multiple: false });
  } catch {
    return fail('io');
  }
  if (picked.canceled) return fail('cancelled');
  const a = picked.assets[0];
  if (a.mimeType && !mimeMatches(a.mimeType, types)) return fail('unsupported');
  return attempt(() => importOne(a.uri, { ...o, kind, mime: a.mimeType }, { size: a.size, name: a.name }));
}

/** Picks one document of the given mime types (`application/pdf`, `image/*`) and stores it. */
export function pickFile(o: Opts & { types: string[] }): Promise<MediaResult<MediaRef>> {
  return pickDocument(o, 'file', o.types);
}

/** Picks one audio file and stores it. */
export function pickAudio(o: Opts): Promise<MediaResult<MediaRef>> {
  return pickDocument(o, 'audio', ['audio/*']);
}

/** Stores a file that already exists on the phone, such as a recording. */
export function importUri(uri: string, o: Opts & { kind: MediaKind; mime?: string }): Promise<MediaResult<MediaRef>> {
  return attempt(() => importOne(uri, o));
}

// --- drafts and lifecycle ------------------------------------------------------------------

/** Moves every file of a draft into its feature folder. Returns the new refs by id. */
export async function commitDraft(draftId: string): Promise<Record<Id, MediaRef>> {
  const dir = draftDir(draftId);
  return serialDrafts(async () => {
    const draft = await readDraft(draftId);
    const out: Record<Id, MediaRef> = {};
    for (const { ref, feature } of draft?.items ?? []) {
      if (!(await backend.exists(ref.path))) continue;
      const path = `media/${segment(feature)}/${ref.id}.${extOf(ref.path)}`;
      await backend.move(ref.path, path);
      out[ref.id] = { ...ref, path };
    }
    await backend.removeDir(dir);
    return out;
  });
}

/** Deletes every file of a draft. */
export async function discardDraft(draftId: string): Promise<void> {
  const dir = draftDir(draftId);
  return serialDrafts(() => backend.removeDir(dir));
}

/** The absolute URI to show or play. Stores never keep this, because the folder can move. */
export function uriOf(ref: MediaRef): string {
  return backend.uri(ref.path);
}

/** True when the file is on the phone. On the web this also loads the blob that `uriOf` returns. */
export function mediaExists(ref: MediaRef): Promise<boolean> {
  return backend.exists(ref.path);
}

/** True when there is room to start a long recording: at least 50 MB free. */
export async function hasRoomToRecord(): Promise<boolean> {
  try {
    return (await backend.freeBytes()) >= SPARE_BYTES;
  } catch {
    return true;
  }
}

/** Deletes files. Files that are already gone are ignored. */
export async function removeMedia(refs: MediaRef | readonly MediaRef[]): Promise<void> {
  for (const ref of Array.isArray(refs) ? (refs as readonly MediaRef[]) : [refs as MediaRef]) await backend.remove(ref.path);
}

/** The raw bytes of a stored file, for `cloud/media.ts`. Null when there is nothing at that path. */
export function readMediaBytes(path: string): Promise<Uint8Array | null> {
  return backend.readBytes(path);
}

const written = new Set<(path: string) => void>();

/**
 * Calls `fn` with the path each time cloud sync writes a file, so a picture that drew a blank
 * (its file was not here yet) can look again. Returns the unsubscribe.
 */
export function onMediaWritten(fn: (path: string) => void): () => void {
  written.add(fn);
  return () => { written.delete(fn); };
}

/** Writes bytes straight to a path, for `cloud/media.ts` pulling in a file another device made. */
export async function writeMediaBytes(path: string, bytes: Uint8Array, mime: string): Promise<void> {
  await backend.putBytes(path, bytes, mime);
  for (const fn of written) fn(path);
}

const isSidecar = (path: string) => path.endsWith(`/${SIDECAR}`);

/**
 * Removes drafts older than 24 hours and, once every store has loaded, files no store refers to.
 * Records deleted less than 30 days ago still refer to their files, so those stay. While any store
 * is read-only or recovered its data is not the whole truth, so no referenced-looking file is touched.
 */
export async function sweepMedia(at: Ms): Promise<{ removed: number }> {
  const stores = registry.list();
  const all = await backend.list();
  const doomed: string[] = [];
  const draftIds = new Set(all.filter((f) => f.path.startsWith('media/tmp/')).map((f) => f.path.split('/')[2]));
  for (const id of draftIds) {
    const draft = SAFE.test(id) ? await readDraft(id) : null;
    if (!draft || at - draft.createdAt > DRAFT_MAX_AGE) {
      await backend.removeDir(`media/tmp/${id}`);
      doomed.push(...all.filter((f) => f.path.startsWith(`media/tmp/${id}/`)).map((f) => f.path));
    }
  }
  if (stores.length > 0 && stores.every((s) => s.hydrated() && s.health() === 'ok')) {
    const keep = new Set(stores.flatMap((s) => s.mediaRefs().map((r) => r.path)));
    for (const f of all) {
      if (f.path.startsWith('media/tmp/') || keep.has(f.path)) continue;
      await backend.remove(f.path);
      doomed.push(f.path);
    }
  }
  return { removed: doomed.filter((p) => !isSidecar(p)).length };
}

/** Bytes stored per feature. Drafts are not counted. */
export async function mediaUsage(): Promise<Record<string, number>> {
  const usage: Record<string, number> = {};
  for (const f of await backend.list()) {
    const feature = f.path.split('/')[1];
    if (feature === 'tmp') continue;
    usage[feature] = (usage[feature] ?? 0) + f.bytes;
  }
  return usage;
}

/** Deletes every stored file, drafts included. */
export function wipeMedia(): Promise<void> {
  return backend.removeDir('media');
}
