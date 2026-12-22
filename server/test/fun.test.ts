import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app';
import type { Config } from '../src/config';
import { giphySource } from '../src/fun/routes';
import { createMemoryDb } from '../src/memoryDb';

const config: Config = {
  production: false, port: 0, mongoUri: null, mongoDb: 'test', googleClientIds: [], webOrigins: [],
  r2AccountId: null, r2AccessKeyId: null, r2SecretAccessKey: null, r2Bucket: 'lokin-media', giphyApiKey: null,
  aiProvider: 'claude', anthropicApiKey: null, anthropicModel: 'm', geminiApiKey: null, geminiModel: 'm', openaiApiKey: null, openaiModel: 'm', openaiBaseUrl: 'https://x.test/v1', aiAllowedEmails: [], aiDailyLimit: 300,
};
const gif = (id: string) => ({ id, url: `https://media1.giphy.com/media/${id}/200.gif` });

describe('FUN-S funny GIFs for Scroll lock', () => {
  it('FUN-S01 without a GIPHY key the route says it is not set up', async () => {
    const res = await request(createApp({ db: createMemoryDb(), config, media: null })).get('/fun/gifs');
    expect(res.status).toBe(503);
    expect(res.body.error).toBe('not_configured');
  });

  it('FUN-S02 it needs no sign-in, returns at most a dozen, and asks the source once while the list is fresh', async () => {
    const source = vi.fn(async () => Array.from({ length: 30 }, (_, i) => gif(`abcd${i}`)));
    const app = createApp({ db: createMemoryDb(), config, media: null, gifs: source });
    const a = await request(app).get('/fun/gifs');
    const b = await request(app).get('/fun/gifs');
    expect(a.status).toBe(200);
    expect(a.body.gifs).toHaveLength(12);
    expect(b.body.gifs).toHaveLength(12);
    expect(source).toHaveBeenCalledTimes(1);
  });

  it('FUN-S03 a source that fails gives an empty list, not an error', async () => {
    const app = createApp({ db: createMemoryDb(), config, media: null, gifs: async () => { throw new Error('down'); } });
    const res = await request(app).get('/fun/gifs');
    expect(res.status).toBe(200);
    expect(res.body.gifs).toEqual([]);
  });

  it('FUN-S04 the GIPHY source asks for family-safe results, keeps small files only, and never repeats a GIF', async () => {
    const urls: string[] = [];
    const fetcher = (async (url: string) => {
      urls.push(url);
      return {
        ok: true,
        json: async () => ({ data: [
          { id: 'small1', images: { fixed_height: { url: 'https://media0.giphy.com/media/small1/200.gif', size: '900000' } } },
          { id: 'huge01', images: { fixed_height: { url: 'https://media0.giphy.com/media/huge01/200.gif', size: '9000000' } } },
          { id: 'bad id', images: { fixed_height: { url: 'https://media0.giphy.com/x.gif', size: '10' } } },
          { id: 'nourl1', images: {} },
        ] }),
      };
    }) as unknown as typeof fetch;
    const gifs = await giphySource('k e y', fetcher)();
    expect(gifs).toEqual([{ id: 'small1', url: 'https://media0.giphy.com/media/small1/200.gif' }]);
    expect(urls.length).toBeGreaterThan(1);
    for (const u of urls) {
      expect(u).toContain('rating=pg');
      expect(u).toContain('api_key=k%20e%20y');
    }
  });
});
