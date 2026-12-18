import cors from 'cors';
import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import { verifyGoogleIdToken, type GoogleVerifier } from './auth/google';
import { authRouter } from './auth/routes';
import type { Config } from './config';
import { fail } from './http';
import { mediaRouter } from './media/routes';
import { createSupabaseStore } from './media/supabase';
import type { MediaStore } from './media/store';
import type { Db } from './repo';
import { syncRouter } from './sync/routes';

export interface Deps {
  db: Db;
  config: Config;
  verifyGoogle?: GoogleVerifier;
  /** Defaults to a real Supabase store when `config.supabaseUrl` and the service role key are set, else null (photo sync is off). */
  media?: MediaStore | null;
}

const defaultMedia = (config: Config): MediaStore | null =>
  config.supabaseUrl && config.supabaseServiceRoleKey
    ? createSupabaseStore(config.supabaseUrl, config.supabaseServiceRoleKey, config.supabaseMediaBucket)
    : null;

export function createApp({ db, config, verifyGoogle = verifyGoogleIdToken, media = defaultMedia(config) }: Deps): Express {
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
  app.use((req, res, next) => (req.path === '/sync' || req.path.startsWith('/sync/') ? json8 : json1)(req, res, next));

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
