import { Router } from 'express';
import { fail } from '../http';
import { createLimiter } from '../limiter';

export interface Gif {
  id: string;
  url: string;
}

/** Where the funny GIFs come from. Null means none are set up: the app shows its covers without them. */
export type GifSource = () => Promise<Gif[]>;

const QUERIES = ['bollywood funny reaction', 'hindi meme funny', 'desi funny reaction', 'bollywood comedy scene'];
const MAX_BYTES = 3 * 1024 * 1024;

interface GiphyItem {
  id?: unknown;
  images?: { fixed_height?: { url?: unknown; size?: unknown } };
}

/** GIPHY search, family-safe results only, the fixed-height rendition (200 px tall, small enough for a phone to keep). */
export function giphySource(apiKey: string, fetcher: typeof fetch = fetch): GifSource {
  return async () => {
    const out = new Map<string, Gif>();
    for (const q of QUERIES) {
      const url = `https://api.giphy.com/v1/gifs/search?api_key=${encodeURIComponent(apiKey)}&q=${encodeURIComponent(q)}&limit=20&rating=pg&lang=hi&bundle=messaging_non_clips`;
      try {
        const res = await fetcher(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) continue;
        const body = (await res.json()) as { data?: GiphyItem[] };
        for (const g of body.data ?? []) {
          const r = g.images?.fixed_height;
          const size = Number(r?.size);
          if (typeof g.id !== 'string' || typeof r?.url !== 'string' || !/^[A-Za-z0-9]{4,40}$/.test(g.id)) continue;
          if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) continue;
          out.set(g.id, { id: g.id, url: r.url });
        }
      } catch {
        // One query failing leaves the others.
      }
    }
    return [...out.values()];
  };
}

const CACHE_MS = 6 * 60 * 60 * 1000;

/**
 * `GET /fun/gifs`: a dozen funny GIFs for Scroll lock's covers, a different dozen each call.
 * Open to anyone with the app: Scroll lock works signed out. The GIPHY key stays here, and the
 * list is cached for six hours so a free key's hourly quota is never in question.
 */
export function funRouter(source: GifSource | null): Router {
  const r = Router();
  const limiter = createLimiter(30, 60 * 60 * 1000);
  let cache: { at: number; gifs: Gif[] } | null = null;

  r.get('/fun/gifs', async (req, res) => {
    if (!source) return fail(res, 503, 'not_configured', 'GIFs are not set up on this server.');
    if (!limiter.hit(req.ip ?? 'unknown')) return fail(res, 429, 'slow_down', 'Too many requests. Try again later.');
    if (!cache || Date.now() - cache.at > CACHE_MS || cache.gifs.length === 0) {
      const gifs = await source().catch(() => [] as Gif[]);
      if (gifs.length > 0 || !cache) cache = { at: Date.now(), gifs };
    }
    const pool = [...cache.gifs];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    res.json({ gifs: pool.slice(0, 12) });
  });

  return r;
}
