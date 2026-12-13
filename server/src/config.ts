export interface Config {
  production: boolean;
  port: number;
  mongoUri: string | null;
  mongoDb: string;
  googleClientIds: string[];
  webOrigins: string[];
}

function list(v: string | undefined): string[] {
  return (v ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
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
    webOrigins: list(env.WEB_ORIGINS),
  };
}
