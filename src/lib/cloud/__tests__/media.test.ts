import type { MediaRef } from '@/lib/media';
import * as mediaLib from '@/lib/media';
import type { StoreEntry } from '@/lib/registry';
import { fakeServer } from '../../../../test/cloud/fakeServer';
import { syncMedia } from '../media';
import { __resetCloudForTests, saveCloud, useCloud } from '../state';
import { writeToken } from '../token';

jest.mock('@/lib/media', () => ({
  ...jest.requireActual('@/lib/media'),
  mediaExists: jest.fn(),
  readMediaBytes: jest.fn(),
  writeMediaBytes: jest.fn(),
}));

const exists = mediaLib.mediaExists as jest.Mock;
const readBytes = mediaLib.readMediaBytes as jest.Mock;
const writeBytes = mediaLib.writeMediaBytes as jest.Mock;

const photo = (path: string): MediaRef => ({ id: path, path, kind: 'photo', mime: 'image/jpeg', bytes: 3, createdAt: 1 });
const entryOf = (refs: MediaRef[]): StoreEntry => ({ mediaRefs: () => refs }) as StoreEntry;

let server: ReturnType<typeof fakeServer>;

beforeEach(async () => {
  process.env.EXPO_PUBLIC_API_URL = 'https://api.test';
  server = fakeServer();
  global.fetch = server.fetchFn as never;
  __resetCloudForTests();
  exists.mockReset();
  readBytes.mockReset();
  writeBytes.mockReset();
  const u = await server.fetchFn('https://api.test/auth/signup', { method: 'POST', headers: {}, body: JSON.stringify({ email: 'me@x.com', password: 'password1', name: 'Me' }) });
  const body = await u.json();
  saveCloud({ user: body.user });
  useCloud.setState({ meta: {}, media: {} });
  await writeToken(body.token);
});
afterEach(() => { delete process.env.EXPO_PUBLIC_API_URL; jest.restoreAllMocks(); });

describe('MEDIA-SYNC photo sync', () => {
  it('MEDIA-SYNC-01 uploads a photo this phone has, once', async () => {
    exists.mockResolvedValue(true);
    readBytes.mockResolvedValue(new Uint8Array([1, 2, 3]));
    const ref = photo('media/squad/p1.jpg');
    await syncMedia([entryOf([ref])]);
    expect(server.media.size).toBe(1);
    expect(useCloud.getState().media[ref.path]).toBe(true);
    // A second run does not upload again: readMediaBytes was called exactly once.
    await syncMedia([entryOf([ref])]);
    expect(readBytes).toHaveBeenCalledTimes(1);
  });

  it('MEDIA-SYNC-02 downloads a photo another device already uploaded', async () => {
    const ref = photo('media/squad/p2.jpg');
    // Simulate another device having pushed it already.
    exists.mockResolvedValue(true);
    readBytes.mockResolvedValue(new Uint8Array([9, 9]));
    await syncMedia([entryOf([ref])]);
    // Now this phone: it has no file locally, but the record (and the server's copy) exist.
    const { user } = useCloud.getState();
    __resetCloudForTests();
    saveCloud({ user });
    exists.mockResolvedValue(false);
    await syncMedia([entryOf([ref])]);
    expect(writeBytes).toHaveBeenCalledWith(ref.path, new Uint8Array([9, 9]), expect.any(String));
    expect(useCloud.getState().media[ref.path]).toBe(true);
    // The bytes came through the Betterish server. A browser may not read the bucket's own link.
    expect(server.fetchFn.mock.calls.some((c) => String(c[0]).startsWith('https://cdn.test/'))).toBe(false);
  });

  it('MEDIA-SYNC-06 photos ticked off under the old storage are sent again, once', async () => {
    const { MEDIA_EPOCH } = jest.requireActual('../state') as typeof import('../state');
    const load = async (saved: object) => {
      let got = {};
      await jest.isolateModulesAsync(async () => {
        const { storage } = require('@/lib/storage') as typeof import('@/lib/storage');
        await storage.set('lokin.cloud.state', JSON.stringify(saved));
        const st = require('../state') as typeof import('../state');
        await st.loadCloud();
        got = st.useCloud.getState().media;
      });
      return got;
    };
    expect(await load({ user: null, meta: {}, media: { 'media/squad/p1.jpg': true } })).toEqual({});
    expect(await load({ user: null, meta: {}, media: { 'media/squad/p1.jpg': true }, mediaEpoch: MEDIA_EPOCH })).toEqual({ 'media/squad/p1.jpg': true });
  });

  it('MEDIA-SYNC-03 a photo nobody has yet stays pending, not marked done', async () => {
    const ref = photo('media/squad/p3.jpg');
    exists.mockResolvedValue(false);
    await syncMedia([entryOf([ref])]);
    expect(writeBytes).not.toHaveBeenCalled();
    expect(useCloud.getState().media[ref.path]).toBeUndefined();
  });

  it('MEDIA-SYNC-04 videos and other non-photo kinds are left alone', async () => {
    const ref: MediaRef = { id: 'v1', path: 'media/squad/v1.mp4', kind: 'video', mime: 'video/mp4', bytes: 3, createdAt: 1 };
    await syncMedia([entryOf([ref])]);
    expect(exists).not.toHaveBeenCalled();
  });

  it('MEDIA-SYNC-05 forgets a photo once it drops out of every synced store', async () => {
    const ref = photo('media/squad/p4.jpg');
    exists.mockResolvedValue(true);
    readBytes.mockResolvedValue(new Uint8Array([1]));
    await syncMedia([entryOf([ref])]);
    expect(useCloud.getState().media[ref.path]).toBe(true);
    await syncMedia([entryOf([])]);
    expect(useCloud.getState().media[ref.path]).toBeUndefined();
  });

  it('MEDIA-SYNC-06 does nothing when signed out', async () => {
    __resetCloudForTests();
    const ref = photo('media/squad/p5.jpg');
    await syncMedia([entryOf([ref])]);
    expect(exists).not.toHaveBeenCalled();
  });
});
