import { readToken } from './token';

/** Where the Betterish API runs (Render). Empty means sync is not set up in this build. */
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
    throw new ApiError(0, 'offline', 'Could not reach the Betterish server. Check your connection.');
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return undefined as T;
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(res.status, String(json.error ?? 'error'), String(json.message ?? 'Something went wrong.'), json);
  return json as T;
}

/** A PUT of raw bytes (a photo), not JSON. Used for media sync, which has its own larger timeout. */
/** A photo's bytes through the server. Null when the server has none (or is too old to serve them this way). */
export async function apiGetBytes(path: string): Promise<{ bytes: Uint8Array; mime: string } | null> {
  if (!cloudConfigured()) throw new ApiError(0, 'not_configured', 'Sync is not set up in this build.');
  const t = await readToken();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), UPLOAD_TIMEOUT_MS);
  try {
    const res = await fetch(`${apiUrl()}${path}`, { headers: t ? { Authorization: `Bearer ${t}` } : {}, signal: ctl.signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new ApiError(res.status, 'error', 'The photo could not be fetched.');
    return { bytes: new Uint8Array(await res.arrayBuffer()), mime: res.headers.get('content-type') ?? '' };
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(0, 'offline', 'Could not reach the Betterish server. Check your connection.');
  } finally {
    clearTimeout(timer);
  }
}

export async function apiPutBytes<T>(path: string, bytes: Uint8Array, mime: string): Promise<T> {
  if (!cloudConfigured()) throw new ApiError(0, 'not_configured', 'Sync is not set up in this build.');
  const t = await readToken();
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), UPLOAD_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${apiUrl()}${path}`, {
      method: 'PUT',
      headers: { 'Content-Type': mime, ...(t ? { Authorization: `Bearer ${t}` } : {}) },
      // A plain `Uint8Array` is a valid fetch body everywhere this runs; only the DOM lib's typing is overly strict about the buffer type.
      body: bytes as BodyInit,
      signal: ctl.signal,
    });
  } catch {
    throw new ApiError(0, 'offline', 'Could not reach the Betterish server. Check your connection.');
  } finally {
    clearTimeout(timer);
  }
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(res.status, String(json.error ?? 'error'), String(json.message ?? 'Something went wrong.'), json);
  return json as T;
}

const UPLOAD_TIMEOUT_MS = 30_000;
