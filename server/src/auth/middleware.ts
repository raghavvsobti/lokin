import type { RequestHandler } from 'express';
import type { Db } from '../repo';
import { fail } from '../http';
import { EXTEND_AFTER_MS, SESSION_MS, hashToken } from './tokens';

export interface AuthInfo {
  userId: string;
  tokenHash: string;
}

export function requireAuth(db: Db): RequestHandler {
  return async (req, res, next) => {
    const header = req.headers.authorization;
    const m = typeof header === 'string' ? /^Bearer ([A-Za-z0-9_-]{20,128})$/.exec(header) : null;
    if (!m || !m[1]) return fail(res, 401, 'unauthorized', 'Sign in to continue.');
    const tokenHash = hashToken(m[1]);
    const session = await db.sessions.findByTokenHash(tokenHash);
    const now = Date.now();
    if (!session || session.expiresAt.getTime() <= now) {
      return fail(res, 401, 'unauthorized', 'Your session has ended. Sign in again.');
    }
    // Sliding expiry, at most once a day.
    const wanted = now + SESSION_MS;
    if (wanted - session.expiresAt.getTime() >= EXTEND_AFTER_MS) {
      await db.sessions.setExpiry(tokenHash, new Date(wanted));
    }
    res.locals.auth = { userId: session.userId, tokenHash } satisfies AuthInfo;
    next();
  };
}
