import { createHash, randomBytes } from 'node:crypto';
import type { Db } from '../repo';

export const SESSION_MS = 90 * 24 * 60 * 60 * 1000;
export const EXTEND_AFTER_MS = 24 * 60 * 60 * 1000;

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export async function createSession(db: Db, userId: string): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  await db.sessions.create({
    tokenHash: hashToken(token),
    userId,
    createdAt: new Date(now),
    expiresAt: new Date(now + SESSION_MS),
  });
  return token;
}
