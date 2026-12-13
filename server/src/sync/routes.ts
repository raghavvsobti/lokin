import { Router } from 'express';
import { requireAuth, type AuthInfo } from '../auth/middleware';
import { fail } from '../http';
import type { Db, StoreRec } from '../repo';

const NAME_RE = /^[a-z]{2,24}$/;

const conflict = (cur: StoreRec) => ({ rev: cur.rev, data: cur.data, updatedAt: cur.updatedAt });

export function syncRouter(db: Db): Router {
  const r = Router();
  r.use('/sync', requireAuth(db));

  r.get('/sync', async (_req, res) => {
    const { userId } = res.locals.auth as AuthInfo;
    res.json({ stores: await db.stores.list(userId) });
  });

  r.get('/sync/:name', async (req, res) => {
    const { userId } = res.locals.auth as AuthInfo;
    const name = req.params.name;
    if (!NAME_RE.test(name)) return fail(res, 400, 'bad_name', 'Store names are 2 to 24 lowercase letters.');
    const doc = await db.stores.get(userId, name);
    if (!doc) return fail(res, 404, 'not_found', 'Nothing is stored under that name yet.');
    res.json({ name: doc.name, rev: doc.rev, data: doc.data, updatedAt: doc.updatedAt });
  });

  r.put('/sync/:name', async (req, res) => {
    const { userId } = res.locals.auth as AuthInfo;
    const name = req.params.name;
    if (!NAME_RE.test(name)) return fail(res, 400, 'bad_name', 'Store names are 2 to 24 lowercase letters.');
    const body: unknown = req.body;
    const b = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
    if (!b || !('baseRev' in b) || !('data' in b)) {
      return fail(res, 400, 'bad_request', 'Send { baseRev, data }.');
    }
    const { baseRev, data } = b;
    if (baseRev !== null && !(typeof baseRev === 'number' && Number.isInteger(baseRev) && baseRev >= 1)) {
      return fail(res, 400, 'bad_request', 'baseRev must be null or a whole number from 1.');
    }
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return fail(res, 400, 'bad_request', 'data must be an object.');
    }
    const now = Date.now();
    const next =
      baseRev === null
        ? await db.stores.create(userId, name, data as Record<string, unknown>, now)
        : await db.stores.update(userId, name, baseRev, data as Record<string, unknown>, now);
    if (next) return res.json({ rev: next.rev, updatedAt: next.updatedAt });

    const cur = await db.stores.get(userId, name);
    if (!cur) return fail(res, 409, 'conflict', 'That store does not exist yet. Send baseRev null to create it.');
    return fail(res, 409, 'conflict', 'The store changed on the server. Merge and try again.', conflict(cur));
  });

  return r;
}
