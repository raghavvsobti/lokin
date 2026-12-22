import cors from 'cors';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import { aiRouter } from './ai/routes';
import type { AiProvider } from './ai/types';
import { verifyGoogleIdToken, type GoogleVerifier } from './auth/google';
import { authRouter } from './auth/routes';
import type { Config } from './config';
import { funRouter, giphySource, type GifSource } from './fun/routes';
import { fail } from './http';
import { mediaRouter } from './media/routes';
import { createR2Store } from './media/r2';
import type { MediaStore } from './media/store';
import type { Db } from './repo';
import { syncRouter } from './sync/routes';

export interface Deps {
  db: Db;
  config: Config;
  verifyGoogle?: GoogleVerifier;
  /** Defaults to a real R2 store when the R2 credentials are set, else null (photo sync is off). */
  media?: MediaStore | null;
  /** Defaults to GIPHY when its key is set, else null (Scroll lock's covers go without GIFs). */
  gifs?: GifSource | null;
  /** Defaults to the models with a key in the config. */
  ai?: AiProvider[];
}

const defaultMedia = (config: Config): MediaStore | null =>
  config.r2AccountId && config.r2AccessKeyId && config.r2SecretAccessKey
    ? createR2Store(config.r2AccountId, config.r2AccessKeyId, config.r2SecretAccessKey, config.r2Bucket)
    : null;

export function createApp({ db, config, verifyGoogle = verifyGoogleIdToken, media = defaultMedia(config), gifs = config.giphyApiKey ? giphySource(config.giphyApiKey) : null, ai }: Deps): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin(origin, cb) {
        // No Origin header: the phone app, curl, Render health checks.
        cb(null, !origin || config.webOrigins.includes(origin));
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type'],
      maxAge: 86400,
    }),
  );

  const json8 = express.json({ limit: '8mb' });
  const json1 = express.json({ limit: '1mb' });
  app.use((req, res, next) => (req.path === '/sync' || req.path.startsWith('/sync/') || req.path === '/ai/chat' ? json8 : json1)(req, res, next));

  app.get('/health', async (_req, res) => {
    try {
      await db.ping();
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false });
    }
  });

  app.use(authRouter(db, config, verifyGoogle, media));
  app.use(syncRouter(db));
  app.use(mediaRouter(db, media));
  app.use(funRouter(gifs));
  app.use(aiRouter(db, config, ai));

  app.use((_req, res) => fail(res, 404, 'not_found', 'No such route.'));

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    const type = (err as { type?: string } | null)?.type;
    if (type === 'entity.too.large') return fail(res, 413, 'too_large', 'That is too large to send.');
    if (type === 'entity.parse.failed' || type === 'encoding.unsupported' || type === 'charset.unsupported') {
      return fail(res, 400, 'bad_request', 'The request body is not valid JSON.');
    }
    // Never log bodies, tokens or request details: error name only.
    console.error('unhandled error:', err instanceof Error ? err.name : typeof err);
    if (res.headersSent) return;
    fail(res, 500, 'server_error', 'Something went wrong on our side.');
  };
  app.use(onError);

  return app;
}
