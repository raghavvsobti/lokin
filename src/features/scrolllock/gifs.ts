/**
 * The funny GIFs on the covers. The service that draws over Reels and Shorts never touches the
 * network, so Betterish fetches a handful here, saves them as files, and hands the service the paths.
 * The list comes from Betterish's own server, which asks GIPHY. No server, or no GIPHY key on it:
 * the covers show the flame and the line, which is the design without the garnish.
 */
// Files written here are read by the native service, not through media.ts, so this is its own small owner of the import.
// eslint-disable-next-line no-restricted-imports
import { Directory, File, Paths } from 'expo-file-system';

import { apiUrl, cloudConfigured } from '@/lib/cloud';
import { now } from '@/lib/time';

import { canLock } from './phone';
import { useScrollLock } from './store';

const KEEP = 6;
const MAX_BYTES = 4 * 1024 * 1024;
const FRESH_MS = 24 * 60 * 60 * 1000;
const TIMEOUT_MS = 15_000;

type Listed = { id: string; url: string };

/** Only GIPHY's own media hosts, over https, with a plain id. Anything else from the list is dropped. */
export function usable(list: unknown): Listed[] {
  if (!Array.isArray(list)) return [];
  const out: Listed[] = [];
  for (const g of list as { id?: unknown; url?: unknown }[]) {
    if (typeof g?.id !== 'string' || typeof g?.url !== 'string' || !/^[A-Za-z0-9]{4,40}$/.test(g.id)) continue;
    let host = '';
    try { const u = new URL(g.url); if (u.protocol === 'https:') host = u.hostname; } catch { /* not a URL */ }
    if (host === 'giphy.com' || host.endsWith('.giphy.com')) out.push({ id: g.id, url: g.url });
  }
  return out;
}

let busy = false;

/** Fetch a fresh handful once a day while the lock is on. Quiet on every failure: the old GIFs stay. */
export async function refreshGifs(): Promise<void> {
  const s = useScrollLock.getState();
  const t = now();
  if (busy || !canLock() || !cloudConfigured() || !s.on) return;
  if (s.gifs.length > 0 && t - s.gifsAt < FRESH_MS) return;
  busy = true;
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
    let listed: Listed[] = [];
    try {
      const res = await fetch(`${apiUrl()}/fun/gifs`, { signal: ctl.signal });
      if (!res.ok) return;
      listed = usable(((await res.json()) as { gifs?: unknown }).gifs).slice(0, KEEP);
    } finally {
      clearTimeout(timer);
    }
    if (listed.length === 0) return;
    const dir = new Directory(Paths.document, 'scrollgifs');
    dir.create({ intermediates: true, idempotent: true });
    const paths: string[] = [];
    const names = new Set<string>();
    for (const g of listed) {
      const file = new File(dir, `${g.id}.gif`);
      try {
        if (!file.exists) await File.downloadFileAsync(g.url, file);
        if (file.exists && file.size > 0 && file.size <= MAX_BYTES) {
          paths.push(decodeURI(file.uri).replace(/^file:\/\//, ''));
          names.add(file.name);
        } else if (file.exists) file.delete();
      } catch { /* this one is skipped */ }
    }
    if (paths.length === 0) return;
    for (const e of dir.list()) {
      if (e instanceof File && !names.has(e.name)) { try { e.delete(); } catch { /* next time */ } }
    }
    useScrollLock.getState().setGifs(paths, t);
  } catch {
    /* offline, or the server has no GIFs to give */
  } finally {
    busy = false;
  }
}
