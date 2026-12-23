import { createApp } from './app';
import { loadConfig } from './config';
import { connectMongo } from './db';
import { createMemoryDb } from './memoryDb';

async function main() {
  const config = loadConfig();
  let db;
  if (config.mongoUri) {
    db = await connectMongo(config.mongoUri, config.mongoDb);
  } else {
    console.warn('MONGODB_URI is not set: using a throwaway in-memory store (development only).');
    db = createMemoryDb();
  }
  const server = createApp({ db, config }).listen(config.port, () => {
    console.log(`Betterish api listening on :${config.port}`);
  });
  const stop = () => {
    server.close(() => void db.close().finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 8000).unref();
  };
  process.on('SIGTERM', stop);
  process.on('SIGINT', stop);
}

main().catch((e: unknown) => {
  console.error('failed to start:', e instanceof Error ? e.message : e);
  process.exit(1);
});
