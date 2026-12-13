import { readToken } from './token';

/** Where the lokin API runs (Render). Empty means sync is not set up in this build. */
// Read on each call (Expo still inlines the literal at build time), so tests can set it.
export const apiUrl = (): string => (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
export const cloudConfigured = (): boolean => apiUrl().length > 0;

export type CloudUser = { id: string; email: string; name: string; google: boolean; createdAt: number };

export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly body?: unknown) {
    super(message);
  }
}

const TIMEOUT_MS = 20_000;

/** One call to the API. Sends the session token when there is one. Render free plans sleep, so the timeout is generous. */
export async function api<T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown, token?: string | null): Promise<T> {
  if (!cloudConfigured()) throw new ApiError(0, 'not_configured', 'Sync is not set up in this build.');
  const t = token === undefined ? await readToken() : token;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${apiUrl()}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctl.signal,
    });
  } catch {
    throw new ApiError(0, 'offline', 'Could not reach the lokin server. Check your connection.');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return undefined as T;
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(res.status, String(json.error ?? 'error'), String(json.message ?? 'Something went wrong.'), json);
  return json as T;
}
