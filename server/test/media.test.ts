import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import type { Config } from '../src/config';
import type { MediaStore } from '../src/media/store';
import { createMemoryDb } from '../src/memoryDb';
import type { Db } from '../src/repo';

const config: Config = {
  production: false,
  port: 0,
  mongoUri: null,
  mongoDb: 'test',
  googleClientIds: [],
  webOrigins: [],
  r2AccountId: null,
  r2AccessKeyId: null,
  r2SecretAccessKey: null,
  r2Bucket: 'lokin-media',
  giphyApiKey: null,
};

let db: Db;
let uploads: { publicId: string; mime: string; bytes: number }[];
let destroyed: string[];
let lost = new Set<string>();
let store: MediaStore;
let app: ReturnType<typeof createApp>;

/** A signed URL is good for a while, then a fresh GET asks the store again (MEDIA-S08). */
const signedUrl = (publicId: string) => `https://test.r2.cloudflarestorage.com/lokin-media/sign/${publicId}?X-Amz-Signature=abc`;

beforeEach(async () => {
  db = createMemoryDb();
  uploads = [];
  lost = new Set();
  destroyed = [];
  store = {
    upload: vi.fn(async (bytes: Buffer, publicId: string, mime: string) => {
      uploads.push({ publicId, mime, bytes: bytes.length });
      return { url: signedUrl(publicId) };
    }),
    urlFor: vi.fn(async (publicId: string) => signedUrl(publicId)),
    read: vi.fn(async (publicId: string) => (uploads.some((u) => u.publicId === publicId) && !lost.has(publicId) ? new Uint8Array([1, 2, 3]) : null)),
    destroy: vi.fn(async (publicId: string) => {
      destroyed.push(publicId);
    }),
  };
  app = createApp({ db, config, media: store });
});

async function signedUp(email = 'ana@example.com') {
  const res = await request(app).post('/auth/signup').send({ email, password: 'hunter2hunter2', name: 'Ana' });
  return res.body.token as string;
}
const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });
const key = (path: string) => `/media/${encodeURIComponent(path)}`;

describe('media', () => {
  it('MEDIA-S01 uploads a photo, then it can be fetched back', async () => {
    const token = await signedUp();
    const path = 'media/squad/p1.jpg';
    const put = await request(app).put(key(path)).set(bearer(token)).set('Content-Type', 'image/jpeg').send(Buffer.from('a jpeg'));
    expect(put.status).toBe(200);
    expect(put.body.url).toContain('/sign/');
    expect(uploads).toHaveLength(1);
    expect(uploads[0]).toMatchObject({ mime: 'image/jpeg', bytes: 6 });
    expect(uploads[0]?.publicId).toContain('squad/p1');

    const got = await request(app).get(key(path)).set(bearer(token));
    expect(got.status).toBe(200);
    expect(got.body).toMatchObject({ url: put.body.url, mime: 'image/jpeg', bytes: 6 });
  });

  it('MEDIA-S02 a photo nobody uploaded is 404, and only images are accepted', async () => {
    const token = await signedUp();
    const miss = await request(app).get(key('media/squad/none.jpg')).set(bearer(token));
    expect(miss.status).toBe(404);

    const bad = await request(app).put(key('media/squad/p1.jpg')).set(bearer(token)).set('Content-Type', 'text/plain').send(Buffer.from('nope'));
    expect(bad.status).toBe(400);
  });

  it('MEDIA-S03 deleting removes the record and asks the store to destroy the asset', async () => {
    const token = await signedUp();
    const path = 'media/squad/p1.jpg';
    await request(app).put(key(path)).set(bearer(token)).set('Content-Type', 'image/jpeg').send(Buffer.from('a jpeg'));
    const del = await request(app).delete(key(path)).set(bearer(token));
    expect(del.status).toBe(204);
    expect(destroyed.length).toBe(1);
    expect((await request(app).get(key(path)).set(bearer(token))).status).toBe(404);
  });

  it('MEDIA-S04 one account cannot read or overwrite another account\'s photo', async () => {
    const a = await signedUp('ana@example.com');
    const b = await signedUp('bo@example.com');
    const path = 'media/squad/p1.jpg';
    await request(app).put(key(path)).set(bearer(a)).set('Content-Type', 'image/jpeg').send(Buffer.from('ana'));
    expect((await request(app).get(key(path)).set(bearer(b))).status).toBe(404);
    await request(app).put(key(path)).set(bearer(b)).set('Content-Type', 'image/jpeg').send(Buffer.from('bo'));
    const anaStill = await request(app).get(key(path)).set(bearer(a));
    expect(anaStill.body.bytes).toBe(3);
  });

  it('MEDIA-S05 without a configured store, uploads and reads both fail cleanly', async () => {
    const offApp = createApp({ db, config, media: null });
    const token = await (async () => {
      const res = await request(offApp).post('/auth/signup').send({ email: 'c@example.com', password: 'hunter2hunter2', name: 'C' });
      return res.body.token as string;
    })();
    const put = await request(offApp).put(key('media/squad/p1.jpg')).set(bearer(token)).set('Content-Type', 'image/jpeg').send(Buffer.from('x'));
    expect(put.status).toBe(503);
    const get = await request(offApp).get(key('media/squad/p1.jpg')).set(bearer(token));
    expect(get.status).toBe(503);
  });

  it('MEDIA-S06 requires a session', async () => {
    expect((await request(app).get(key('media/squad/p1.jpg'))).status).toBe(401);
  });

  it('MEDIA-S09 the bytes come through the server, for the owner only, and a photo lost from storage is forgotten', async () => {
    const token = await signedUp();
    const path = 'media/squad/p9.jpg';
    await request(app).put(key(path)).set(bearer(token)).set('Content-Type', 'image/jpeg').send(Buffer.from('a jpeg'));
    const got = await request(app).get(`${key(path)}/bytes`).set(bearer(token)).buffer(true).parse((res, cb) => { const chunks: Buffer[] = []; res.on('data', (c: Buffer) => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks))); });
    expect(got.status).toBe(200);
    expect(got.headers['content-type']).toContain('image/jpeg');
    expect([...(got.body as Buffer)]).toEqual([1, 2, 3]);
    const other = await signedUp('bo@example.com');
    expect((await request(app).get(`${key(path)}/bytes`).set(bearer(other))).status).toBe(404);
    expect((await request(app).get(`${key(path)}/bytes`)).status).toBe(401);
    lost.add(uploads[0]!.publicId);
    expect((await request(app).get(`${key(path)}/bytes`).set(bearer(token))).status).toBe(404);
    expect((await request(app).get(key(path)).set(bearer(token))).status).toBe(404);
  });

  it('MEDIA-S10 a bucket that refuses says why, by name only', async () => {
    const token = await signedUp();
    (store.upload as ReturnType<typeof vi.fn>).mockRejectedValueOnce(Object.assign(new Error('secret detail https://x?sig=abc'), { name: 'AccessDenied', $metadata: { httpStatusCode: 403 } }));
    const res = await request(app).put(key('media/squad/p10.jpg')).set(bearer(token)).set('Content-Type', 'image/jpeg').send(Buffer.from('a jpeg'));
    expect(res.status).toBe(502);
    expect(res.body).toMatchObject({ error: 'storage_failed', reason: 'AccessDenied (403)' });
    expect(res.body.message).toContain('Object Read and Write');
    expect(JSON.stringify(res.body)).not.toContain('sig=');
    expect((await request(app).get(key('media/squad/p10.jpg')).set(bearer(token))).status).toBe(404);
  });

  it('MEDIA-S08 a GET asks the store for a fresh URL instead of reusing the one from upload', async () => {
    const token = await signedUp();
    const path = 'media/squad/p1.jpg';
    await request(app).put(key(path)).set(bearer(token)).set('Content-Type', 'image/jpeg').send(Buffer.from('a jpeg'));
    const urlForCallsAfterUpload = (store.urlFor as ReturnType<typeof vi.fn>).mock.calls.length;
    await request(app).get(key(path)).set(bearer(token));
    await request(app).get(key(path)).set(bearer(token));
    expect((store.urlFor as ReturnType<typeof vi.fn>).mock.calls.length).toBe(urlForCallsAfterUpload + 2);
  });

  it('MEDIA-S07 deleting the account destroys every photo it owns', async () => {
    const token = await signedUp();
    await request(app).put(key('media/squad/p1.jpg')).set(bearer(token)).set('Content-Type', 'image/jpeg').send(Buffer.from('a'));
    await request(app).put(key('media/squad/p2.jpg')).set(bearer(token)).set('Content-Type', 'image/jpeg').send(Buffer.from('b'));
    const del = await request(app).delete('/account').set(bearer(token));
    expect(del.status).toBe(204);
    expect(destroyed.length).toBe(2);
  });
});
