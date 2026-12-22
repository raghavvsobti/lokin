import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import type { GoogleIdentity, GoogleVerifier } from '../src/auth/google';
import { hashToken } from '../src/auth/tokens';
import type { Config } from '../src/config';
import { createMemoryDb } from '../src/memoryDb';
import type { Db } from '../src/repo';

const config: Config = {
  production: false,
  port: 0,
  mongoUri: null,
  mongoDb: 'test',
  googleClientIds: ['web.apps.googleusercontent.com'],
  webOrigins: ['https://lokin.vercel.app', 'http://localhost:8081'],
  r2AccountId: null,
  r2AccessKeyId: null,
  r2SecretAccessKey: null,
  r2Bucket: 'lokin-media',
  giphyApiKey: null,
  aiProvider: 'claude', anthropicApiKey: null, anthropicModel: 'm', geminiApiKey: null, geminiModel: 'm', openaiApiKey: null, openaiModel: 'm', openaiBaseUrl: 'https://x.test/v1', aiAllowedEmails: [], aiDailyLimit: 300,
};

let db: Db;
let identity: GoogleIdentity;
let verify: ReturnType<typeof vi.fn<GoogleVerifier>>;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  db = createMemoryDb();
  identity = { sub: 'g-1', email: 'Gina@Example.com', emailVerified: true, name: 'Gina' };
  verify = vi.fn<GoogleVerifier>(async (t) => {
    if (t !== 'good-token') throw new Error('bad');
    return identity;
  });
  app = createApp({ db, config, verifyGoogle: verify });
});

async function signup(email = 'ana@example.com', password = 'hunter2hunter2', name?: string) {
  const res = await request(app).post('/auth/signup').send({ email, password, name });
  return res;
}
const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

describe('health', () => {
  it('returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
  it('returns 503 when the db is down', async () => {
    db.ping = async () => {
      throw new Error('down');
    };
    expect((await request(app).get('/health')).status).toBe(503);
  });
});

describe('auth', () => {
  it('signup, me, logout, then token is dead', async () => {
    const res = await signup('  Ana@Example.com ', 'hunter2hunter2', 'Ana');
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ email: 'ana@example.com', name: 'Ana', google: false });
    expect(typeof res.body.user.id).toBe('string');
    expect(typeof res.body.user.createdAt).toBe('number');
    expect(res.body.user.passwordHash).toBeUndefined();
    const token = res.body.token as string;
    expect(Buffer.from(token, 'base64url').length).toBe(32);

    const me = await request(app).get('/auth/me').set(bearer(token));
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('ana@example.com');

    expect((await request(app).post('/auth/logout').set(bearer(token))).status).toBe(204);
    const again = await request(app).get('/auth/me').set(bearer(token));
    expect(again.status).toBe(401);
    expect(again.body.error).toBe('unauthorized');
  });

  it('stores only the token hash', async () => {
    const { body } = await signup();
    expect(await db.sessions.findByTokenHash(body.token)).toBeNull();
    expect(await db.sessions.findByTokenHash(hashToken(body.token))).not.toBeNull();
  });

  it('defaults the name to the email local part', async () => {
    const res = await signup('bob@example.com');
    expect(res.body.user.name).toBe('bob');
  });

  it('login works with any email casing', async () => {
    await signup('ana@example.com');
    const res = await request(app).post('/auth/login').send({ email: 'ANA@example.com', password: 'hunter2hunter2' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe('ana@example.com');
  });

  it('rejects a duplicate email with 409', async () => {
    await signup('ana@example.com');
    const res = await signup('ANA@example.com');
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('email_taken');
  });

  it('rejects weak passwords and bad emails', async () => {
    const weak = await signup('ana@example.com', 'short');
    expect(weak.status).toBe(400);
    expect(weak.body.error).toBe('weak_password');
    const nonString = await request(app).post('/auth/signup').send({ email: 'a@b.co', password: 12345678 });
    expect(nonString.body.error).toBe('weak_password');
    const bad = await signup('not-an-email');
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe('invalid_email');
    const obj = await request(app).post('/auth/signup').send({ email: { $ne: 1 }, password: 'hunter2hunter2' });
    expect(obj.body.error).toBe('invalid_email');
    const noBody = await request(app).post('/auth/signup');
    expect(noBody.status).toBe(400);
  });

  it('gives the same 401 for wrong password and unknown email', async () => {
    await signup('ana@example.com');
    const wrong = await request(app).post('/auth/login').send({ email: 'ana@example.com', password: 'nope-nope-nope' });
    const unknown = await request(app).post('/auth/login').send({ email: 'who@example.com', password: 'nope-nope-nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.error).toBe('bad_credentials');
  });

  it('rate limits login to 10 attempts per ip and email', async () => {
    await signup('ana@example.com');
    for (let i = 0; i < 10; i++) {
      const r = await request(app).post('/auth/login').send({ email: 'ana@example.com', password: 'wrong-wrong' });
      expect(r.status).toBe(401);
    }
    const blocked = await request(app).post('/auth/login').send({ email: 'ana@example.com', password: 'hunter2hunter2' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toBe('too_many_attempts');
    // another email is not affected
    const other = await request(app).post('/auth/login').send({ email: 'zed@example.com', password: 'x' });
    expect(other.status).toBe(401);
  });

  it('rejects missing, malformed and unknown tokens', async () => {
    expect((await request(app).get('/auth/me')).status).toBe(401);
    expect((await request(app).get('/auth/me').set('Authorization', 'Basic abc')).status).toBe(401);
    expect((await request(app).get('/auth/me').set(bearer('x'.repeat(43)))).status).toBe(401);
  });

  it('rejects an expired session', async () => {
    const { body } = await signup();
    await db.sessions.setExpiry(hashToken(body.token), new Date(Date.now() - 1000));
    const res = await request(app).get('/auth/me').set(bearer(body.token));
    expect(res.status).toBe(401);
  });

  it('extends a session that is more than a day into its life', async () => {
    const { body } = await signup();
    const h = hashToken(body.token);
    const soon = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    await db.sessions.setExpiry(h, soon);
    await request(app).get('/auth/me').set(bearer(body.token)).expect(200);
    const s = await db.sessions.findByTokenHash(h);
    expect(s!.expiresAt.getTime()).toBeGreaterThan(Date.now() + 89 * 24 * 60 * 60 * 1000);
  });

  it('does not rewrite a fresh session', async () => {
    const { body } = await signup();
    const h = hashToken(body.token);
    const before = (await db.sessions.findByTokenHash(h))!.expiresAt.getTime();
    await request(app).get('/auth/me').set(bearer(body.token)).expect(200);
    expect((await db.sessions.findByTokenHash(h))!.expiresAt.getTime()).toBe(before);
  });
});

describe('google', () => {
  it('creates a new account', async () => {
    const res = await request(app).post('/auth/google').send({ idToken: 'good-token' });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'gina@example.com', name: 'Gina', google: true });
    expect(verify).toHaveBeenCalledWith('good-token', config.googleClientIds);
    await request(app).get('/auth/me').set(bearer(res.body.token)).expect(200);
  });

  it('signs in again to the same account', async () => {
    const a = await request(app).post('/auth/google').send({ idToken: 'good-token' });
    const b = await request(app).post('/auth/google').send({ idToken: 'good-token' });
    expect(b.body.user.id).toBe(a.body.user.id);
  });

  it('links to an existing password account with the same email', async () => {
    const s = await signup('gina@example.com', 'hunter2hunter2', 'Gina P');
    const res = await request(app).post('/auth/google').send({ idToken: 'good-token' });
    expect(res.status).toBe(200);
    expect(res.body.user.id).toBe(s.body.user.id);
    expect(res.body.user.google).toBe(true);
    // password login still works
    await request(app).post('/auth/login').send({ email: 'gina@example.com', password: 'hunter2hunter2' }).expect(200);
  });

  it('rejects invalid tokens, non-string tokens and unverified emails', async () => {
    const bad = await request(app).post('/auth/google').send({ idToken: 'forged' });
    expect(bad.status).toBe(401);
    expect(bad.body.error).toBe('bad_google_token');
    expect((await request(app).post('/auth/google').send({ idToken: 5 })).status).toBe(401);
    expect((await request(app).post('/auth/google').send({})).status).toBe(401);
    identity.emailVerified = false;
    expect((await request(app).post('/auth/google').send({ idToken: 'good-token' })).status).toBe(401);
  });

  it('a google-only account cannot log in with a password', async () => {
    await request(app).post('/auth/google').send({ idToken: 'good-token' });
    const res = await request(app).post('/auth/login').send({ email: 'gina@example.com', password: '' });
    expect(res.status).toBe(401);
  });
});

describe('sync', () => {
  let token: string;
  beforeEach(async () => {
    token = (await signup()).body.token;
  });
  const put = (name: string, body: unknown, t = token) =>
    request(app).put(`/sync/${name}`).set(bearer(t)).send(body as object);

  it('requires auth', async () => {
    expect((await request(app).get('/sync')).status).toBe(401);
    expect((await request(app).get('/sync/people')).status).toBe(401);
    expect((await request(app).put('/sync/people').send({ baseRev: null, data: {} })).status).toBe(401);
  });

  it('creates with baseRev null, increments rev, and reads back', async () => {
    const t0 = Date.now();
    const a = await put('people', { baseRev: null, data: { list: [1] } });
    expect(a.status).toBe(200);
    expect(a.body.rev).toBe(1);
    expect(a.body.updatedAt).toBeGreaterThanOrEqual(t0);

    const b = await put('people', { baseRev: 1, data: { list: [1, 2] } });
    expect(b.body.rev).toBe(2);
    const c = await put('people', { baseRev: 2, data: { list: [] } });
    expect(c.body.rev).toBe(3);

    const got = await request(app).get('/sync/people').set(bearer(token));
    expect(got.status).toBe(200);
    expect(got.body).toEqual({ name: 'people', rev: 3, data: { list: [] }, updatedAt: c.body.updatedAt });
  });

  it('409s on a stale baseRev and returns the current doc', async () => {
    await put('people', { baseRev: null, data: { v: 1 } });
    await put('people', { baseRev: 1, data: { v: 2 } });
    const stale = await put('people', { baseRev: 1, data: { v: 'mine' } });
    expect(stale.status).toBe(409);
    expect(stale.body.error).toBe('conflict');
    expect(stale.body.rev).toBe(2);
    expect(stale.body.data).toEqual({ v: 2 });
    expect(typeof stale.body.updatedAt).toBe('number');
    // the doc did not change
    const got = await request(app).get('/sync/people').set(bearer(token));
    expect(got.body.data).toEqual({ v: 2 });
  });

  it('409s on baseRev null when the doc exists', async () => {
    await put('people', { baseRev: null, data: { v: 1 } });
    const res = await put('people', { baseRev: null, data: { v: 2 } });
    expect(res.status).toBe(409);
    expect(res.body.rev).toBe(1);
    expect(res.body.data).toEqual({ v: 1 });
  });

  it('409s on a numeric baseRev when nothing exists', async () => {
    const res = await put('people', { baseRev: 1, data: {} });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('conflict');
  });

  it('lets only one of two concurrent writers win', async () => {
    await put('people', { baseRev: null, data: { v: 0 } });
    const [a, b] = await Promise.all([
      put('people', { baseRev: 1, data: { v: 'a' } }),
      put('people', { baseRev: 1, data: { v: 'b' } }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
  });

  it('lists the manifest', async () => {
    expect((await request(app).get('/sync').set(bearer(token))).body).toEqual({ stores: [] });
    await put('people', { baseRev: null, data: {} });
    await put('health', { baseRev: null, data: {} });
    await put('health', { baseRev: 1, data: { a: 1 } });
    const res = await request(app).get('/sync').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.stores).toEqual([
      { name: 'health', rev: 2, updatedAt: expect.any(Number) },
      { name: 'people', rev: 1, updatedAt: expect.any(Number) },
    ]);
  });

  it('404s for an unknown store', async () => {
    const res = await request(app).get('/sync/people').set(bearer(token));
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('not_found');
  });

  it('400s on bad store names', async () => {
    for (const name of ['a', 'People', 'peo_ple', 'x'.repeat(25), 'abc1']) {
      const p = await put(name, { baseRev: null, data: {} });
      expect(p.status, name).toBe(400);
      expect(p.body.error).toBe('bad_name');
      const g = await request(app).get(`/sync/${name}`).set(bearer(token));
      expect(g.status, name).toBe(400);
    }
    expect((await put('ab', { baseRev: null, data: {} })).status).toBe(200);
    expect((await put('x'.repeat(24), { baseRev: null, data: {} })).status).toBe(200);
  });

  it('validates the body shape', async () => {
    expect((await put('people', { data: {} })).status).toBe(400);
    expect((await put('people', { baseRev: null })).status).toBe(400);
    expect((await put('people', { baseRev: '1', data: {} })).status).toBe(400);
    expect((await put('people', { baseRev: 1.5, data: {} })).status).toBe(400);
    expect((await put('people', { baseRev: 0, data: {} })).status).toBe(400);
    expect((await put('people', { baseRev: null, data: [] })).status).toBe(400);
    expect((await put('people', { baseRev: null, data: 'str' })).status).toBe(400);
    expect((await put('people', { baseRev: null, data: null })).status).toBe(400);
    const bad = await request(app)
      .put('/sync/people')
      .set(bearer(token))
      .set('Content-Type', 'application/json')
      .send('{not json');
    expect(bad.status).toBe(400);
  });

  it('accepts a body just under 8 MB and rejects one over it with 413', async () => {
    const ok = await put('people', { baseRev: null, data: { blob: 'x'.repeat(7 * 1024 * 1024) } });
    expect(ok.status).toBe(200);
    const big = await put('people', { baseRev: 1, data: { blob: 'x'.repeat(8 * 1024 * 1024 + 10) } });
    expect(big.status).toBe(413);
    expect(big.body.error).toBe('too_large');
  });

  it('limits non-sync bodies to 1 MB', async () => {
    const res = await request(app)
      .post('/auth/signup')
      .send({ email: 'a@b.co', password: 'x'.repeat(2 * 1024 * 1024) });
    expect(res.status).toBe(413);
  });

  it('isolates data between users', async () => {
    const other = (await signup('bea@example.com')).body.token as string;
    await put('people', { baseRev: null, data: { owner: 'ana' } });
    // other user sees nothing
    expect((await request(app).get('/sync/people').set(bearer(other))).status).toBe(404);
    expect((await request(app).get('/sync').set(bearer(other))).body.stores).toEqual([]);
    // other user can create the same name independently, starting at rev 1
    const theirs = await put('people', { baseRev: null, data: { owner: 'bea' } }, other);
    expect(theirs.status).toBe(200);
    expect(theirs.body.rev).toBe(1);
    // and cannot overwrite the first user's doc
    const mine = await request(app).get('/sync/people').set(bearer(token));
    expect(mine.body.data).toEqual({ owner: 'ana' });
    // or delete it via the other account
    await request(app).delete('/account').set(bearer(other)).expect(204);
    expect((await request(app).get('/sync/people').set(bearer(token))).status).toBe(200);
  });
});

describe('account deletion', () => {
  it('wipes the user, sessions and stores', async () => {
    const a = await signup('ana@example.com');
    const token = a.body.token as string;
    const second = (await request(app).post('/auth/login').send({ email: 'ana@example.com', password: 'hunter2hunter2' })).body
      .token as string;
    await request(app).put('/sync/people').set(bearer(token)).send({ baseRev: null, data: { a: 1 } }).expect(200);
    await request(app).put('/sync/health').set(bearer(token)).send({ baseRev: null, data: { b: 1 } }).expect(200);

    expect((await request(app).delete('/account').set(bearer(token))).status).toBe(204);

    expect(await db.users.findById(a.body.user.id)).toBeNull();
    expect(await db.users.findByEmail('ana@example.com')).toBeNull();
    expect(await db.stores.list(a.body.user.id)).toEqual([]);
    expect(await db.sessions.findByTokenHash(hashToken(token))).toBeNull();
    expect(await db.sessions.findByTokenHash(hashToken(second))).toBeNull();
    expect((await request(app).get('/auth/me').set(bearer(second))).status).toBe(401);
    // the email is free again
    expect((await signup('ana@example.com')).status).toBe(201);
  });

  it('requires auth', async () => {
    expect((await request(app).delete('/account')).status).toBe(401);
  });
});

describe('cors and headers', () => {
  it('allows a listed origin', async () => {
    const res = await request(app).get('/health').set('Origin', 'https://lokin.vercel.app');
    expect(res.headers['access-control-allow-origin']).toBe('https://lokin.vercel.app');
  });
  it('answers preflight for a listed origin', async () => {
    const res = await request(app)
      .options('/sync/people')
      .set('Origin', 'http://localhost:8081')
      .set('Access-Control-Request-Method', 'PUT')
      .set('Access-Control-Request-Headers', 'authorization,content-type');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:8081');
    expect(res.headers['access-control-allow-headers']).toMatch(/Authorization/i);
  });
  it('allows requests with no Origin', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
  });
  it('gives an unlisted origin no CORS headers', async () => {
    const res = await request(app).get('/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
  it('sends helmet headers and a json 404', async () => {
    const res = await request(app).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('not_found');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
