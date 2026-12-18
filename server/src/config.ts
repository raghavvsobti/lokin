export interface Config {
  production: boolean;
  port: number;
  mongoUri: string | null;
  mongoDb: string;
  googleClientIds: string[];
  webOrigins: string[];
  /** The Supabase project photos upload to. Null means photo sync is off: the rest of the app works without it. */
  supabaseUrl: string | null;
  /** The service role key for that project. Server-only: never sent to a phone. */
  supabaseServiceRoleKey: string | null;
  /** A private Storage bucket in that project, created ahead of time. */
  supabaseMediaBucket: string;
}

function list(v: string | undefined): string[] {
  return (v ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/** `https://Lokin.vercel.app/` and `lokin.vercel.app` both become `https://lokin.vercel.app`. */
export function originOf(v: string): string {
  const t = v.trim().replace(/\/+$/, '');
  const withScheme = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    return new URL(withScheme).origin;
  } catch {
    return t.toLowerCase();
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const production = env.NODE_ENV === 'production';
  const mongoUri = env.MONGODB_URI?.trim() || null;
  if (production && !mongoUri) {
    throw new Error(
      'MONGODB_URI is required in production. Set it to your MongoDB Atlas connection string (see server/README.md).',
    );
  }
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`PORT must be a number between 1 and 65535, got "${env.PORT}".`);
  }
  return {
    production,
    port,
    mongoUri,
    mongoDb: env.MONGODB_DB?.trim() || 'lokin',
    googleClientIds: list(env.GOOGLE_CLIENT_IDS),
    // People paste addresses with a slash at the end or in capitals. A browser sends neither.
    webOrigins: list(env.WEB_ORIGINS).map(originOf),
    supabaseUrl: env.SUPABASE_URL?.trim() || null,
    supabaseServiceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null,
    supabaseMediaBucket: env.SUPABASE_MEDIA_BUCKET?.trim() || 'lokin-media',
  };
}
