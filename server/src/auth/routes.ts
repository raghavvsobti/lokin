import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router, type Request } from 'express';
import type { Config } from '../config';
import { fail } from '../http';
import { createLimiter } from '../limiter';
import type { MediaStore } from '../media/cloudinary';
import { DuplicateError, type Db, type UserRec } from '../repo';
import type { GoogleVerifier } from './google';
import { requireAuth, type AuthInfo } from './middleware';
import { createSession } from './tokens';

const BCRYPT_COST = 10;
// Compared against when the email is unknown so both paths take similar time.
const DUMMY_HASH = bcrypt.hashSync('lokin-dummy-password', BCRYPT_COST);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BAD_LOGIN = 'Email or password is not right.';

export const publicUser = (u: UserRec) => ({
  id: u.id,
  email: u.email,
  name: u.name,
  google: Boolean(u.googleSub),
  createdAt: u.createdAt,
});

const normEmail = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const e = v.trim().toLowerCase();
  return e.length <= 254 && EMAIL_RE.test(e) ? e : null;
};

const bodyOf = (req: Request): Record<string, unknown> =>
  req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? (req.body as Record<string, unknown>) : {};

export function authRouter(db: Db, config: Config, verifyGoogle: GoogleVerifier, media: MediaStore | null = null): Router {
  const r = Router();
  const loginLimiter = createLimiter(10, 15 * 60 * 1000);
  const signupLimiter = createLimiter(20, 60 * 60 * 1000);
  const googleLimiter = createLimiter(30, 15 * 60 * 1000);
  const auth = requireAuth(db);

  r.post('/auth/signup', async (req, res) => {
    if (!signupLimiter.hit(req.ip ?? 'unknown')) {
      return fail(res, 429, 'too_many_attempts', 'Too many sign-ups. Try again later.');
    }
    const b = bodyOf(req);
    const email = normEmail(b.email);
    if (!email) return fail(res, 400, 'invalid_email', 'Enter a valid email address.');
    if (typeof b.password !== 'string' || b.password.length < 8) {
      return fail(res, 400, 'weak_password', 'Use at least 8 characters for your password.');
    }
    if (Buffer.byteLength(b.password) > 72) {
      return fail(res, 400, 'weak_password', 'Use at most 72 bytes for your password.');
    }
    if (b.name !== undefined && b.name !== null && typeof b.name !== 'string') {
      return fail(res, 400, 'invalid_name', 'Name must be text.');
    }
    const name = (typeof b.name === 'string' ? b.name.trim() : '').slice(0, 80) || email.split('@')[0]!;
    if (await db.users.findByEmail(email)) return fail(res, 409, 'email_taken', 'That email already has an account.');
    const user: UserRec = {
      id: randomUUID(),
      email,
      name,
      passwordHash: await bcrypt.hash(b.password, BCRYPT_COST),
      createdAt: Date.now(),
    };
    try {
      await db.users.create(user);
    } catch (e) {
      if (e instanceof DuplicateError) return fail(res, 409, 'email_taken', 'That email already has an account.');
      throw e;
    }
    const token = await createSession(db, user.id);
    res.status(201).json({ token, user: publicUser(user) });
  });

  r.post('/auth/login', async (req, res) => {
    const b = bodyOf(req);
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase().slice(0, 254) : '';
    const key = `${req.ip ?? 'unknown'}|${email}`;
    if (!loginLimiter.hit(key)) {
      return fail(res, 429, 'too_many_attempts', 'Too many attempts. Try again in 15 minutes.');
    }
    if (!email || typeof b.password !== 'string' || b.password.length > 1024) {
      return fail(res, 401, 'bad_credentials', BAD_LOGIN);
    }
    const user = await db.users.findByEmail(email);
    const ok = await bcrypt.compare(b.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !user.passwordHash || !ok) return fail(res, 401, 'bad_credentials', BAD_LOGIN);
    loginLimiter.reset(key);
    const token = await createSession(db, user.id);
    res.json({ token, user: publicUser(user) });
  });

  r.post('/auth/google', async (req, res) => {
    if (!googleLimiter.hit(req.ip ?? 'unknown')) {
      return fail(res, 429, 'too_many_attempts', 'Too many attempts. Try again later.');
    }
    const { idToken } = bodyOf(req);
    if (typeof idToken !== 'string' || idToken.length === 0 || idToken.length > 8192) {
      return fail(res, 401, 'bad_google_token', 'Google sign-in failed. Try again.');
    }
    let identity;
    try {
      identity = await verifyGoogle(idToken, config.googleClientIds);
    } catch {
      return fail(res, 401, 'bad_google_token', 'Google sign-in failed. Try again.');
    }
    const email = normEmail(identity.email);
    if (!identity.sub || !email || !identity.emailVerified) {
      return fail(res, 401, 'bad_google_token', 'Google sign-in failed. Try again.');
    }

    const resolve = async (): Promise<UserRec> => {
      const bySub = await db.users.findByGoogleSub(identity.sub);
      if (bySub) return bySub;
      const byEmail = await db.users.findByEmail(email);
      if (byEmail) {
        // Google verified this email: link to the existing account.
        await db.users.update(byEmail.id, { googleSub: identity.sub });
        return { ...byEmail, googleSub: identity.sub };
      }
      const user: UserRec = {
        id: randomUUID(),
        email,
        name: (identity.name ?? '').trim().slice(0, 80) || email.split('@')[0]!,
        googleSub: identity.sub,
        createdAt: Date.now(),
      };
      await db.users.create(user);
      return user;
    };

    let user: UserRec;
    try {
      user = await resolve();
    } catch (e) {
      if (!(e instanceof DuplicateError)) throw e;
      user = await resolve(); // lost a race with another request: look again
    }
    const token = await createSession(db, user.id);
    res.json({ token, user: publicUser(user) });
  });

  r.get('/auth/me', auth, async (_req, res) => {
    const { userId } = res.locals.auth as AuthInfo;
    const user = await db.users.findById(userId);
    if (!user) return fail(res, 401, 'unauthorized', 'Sign in to continue.');
    res.json({ user: publicUser(user) });
  });

  r.post('/auth/logout', auth, async (_req, res) => {
    const { tokenHash } = res.locals.auth as AuthInfo;
    await db.sessions.delete(tokenHash);
    res.status(204).end();
  });

  r.delete('/account', auth, async (_req, res) => {
    const { userId } = res.locals.auth as AuthInfo;
    if (media) {
      const photos = await db.media.listByUser(userId);
      await Promise.all(photos.map((p) => media.destroy(p.publicId).catch(() => undefined)));
    }
    await db.media.deleteByUser(userId);
    await db.stores.deleteByUser(userId);
    await db.sessions.deleteByUser(userId);
    await db.users.delete(userId);
    res.status(204).end();
  });

  return r;
}
