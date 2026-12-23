import express, { Router } from 'express';
import { requireAuth } from '../auth/middleware';
import { fail } from '../http';
import type { Db, MediaRec } from '../repo';
import { publicIdOf, type MediaStore } from './store';

const MAX_BYTES = 12 * 1024 * 1024;
const raw = express.raw({ type: () => true, limit: MAX_BYTES });

/**
 * A synced store already carries a photo's record (its path, size, dimensions) to every device
 * (`server/src/sync`); this is the bytes behind it. One photo per path per account, overwritten in
 * place, named opaquely by the client's own storage path so nothing here needs to know what
 * feature it belongs to.
 */
export function mediaRouter(db: Db, store: MediaStore | null): Router {
  const r = Router();
  const auth = requireAuth(db);
  r.use('/media', auth);

  r.get('/media/:key', async (req, res) => {
    if (!store) return fail(res, 503, 'not_configured', 'Photo sync is not set up on this server.');
    const path = decodeURIComponent(req.params.key);
    const { userId } = res.locals.auth as { userId: string };
    const rec = await db.media.get(userId, path);
    if (!rec) return fail(res, 404, 'not_found', 'Nobody has uploaded that photo yet.');
    const url = await store.urlFor(rec.publicId);
    res.json({ url, mime: rec.mime, bytes: rec.bytes, updatedAt: rec.updatedAt });
  });

  // The bytes themselves, through this server. A browser cannot read a signed bucket URL unless the
  // bucket allows its origin, and nothing in the set-up asks for that. This way needs no bucket rules.
  r.get('/media/:key/bytes', async (req, res) => {
    if (!store) return fail(res, 503, 'not_configured', 'Photo sync is not set up on this server.');
    const path = decodeURIComponent(req.params.key);
    const { userId } = res.locals.auth as { userId: string };
    const rec = await db.media.get(userId, path);
    if (!rec) return fail(res, 404, 'not_found', 'Nobody has uploaded that photo yet.');
    const bytes = await store.read(rec.publicId);
    // The record is older than the bucket (photo storage moved): forget it, so the phone that has the photo sends it again.
    if (!bytes) { await db.media.remove(userId, path); return fail(res, 404, 'not_found', 'That photo is not in storage. The phone that has it will send it again.'); }
    res.setHeader('Content-Type', rec.mime);
    res.setHeader('Cache-Control', 'private, no-store');
    res.end(Buffer.from(bytes));
  });

  r.put('/media/:key', raw, async (req, res) => {
    if (!store) return fail(res, 503, 'not_configured', 'Photo sync is not set up on this server.');
    const path = decodeURIComponent(req.params.key);
    const { userId } = res.locals.auth as { userId: string };
    const mime = req.headers['content-type'] ?? '';
    if (!mime.startsWith('image/')) return fail(res, 400, 'bad_request', 'Only photos go through media sync.');
    const bytes = req.body as Buffer;
    if (!Buffer.isBuffer(bytes) || bytes.length === 0) return fail(res, 400, 'bad_request', 'That photo was empty.');
    const publicId = publicIdOf(userId, path);
    const { url } = await store.upload(bytes, publicId, mime);
    const rec: MediaRec = { userId, path, publicId, mime, bytes: bytes.length, updatedAt: Date.now() };
    await db.media.put(rec);
    res.json({ url });
  });

  r.delete('/media/:key', async (req, res) => {
    const path = decodeURIComponent(req.params.key);
    const { userId } = res.locals.auth as { userId: string };
    const rec = await db.media.get(userId, path);
    if (rec && store) await store.destroy(rec.publicId).catch(() => undefined);
    await db.media.remove(userId, path);
    res.status(204).end();
  });

  return r;
}
