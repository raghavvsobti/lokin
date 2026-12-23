/** A tiny in-memory copy of the Betterish API (docs/API.md) behind a fake fetch, for app tests. */
type Doc = { rev: number; data: unknown; updatedAt: number };
type User = { id: string; email: string; name: string; password?: string; google: boolean; createdAt: number };
type MediaRec = { bytes: Uint8Array; mime: string; updatedAt: number };
type Init = { method?: string; headers?: Record<string, string>; body?: unknown };

export function fakeServer() {
  const users = new Map<string, User>();
  const sessions = new Map<string, string>();
  const docs = new Map<string, Doc>(); // `${userId}:${name}`
  const media = new Map<string, MediaRec>(); // `${userId}:${path}`
  let n = 0;
  const json = (status: number, body?: unknown) => ({ ok: status < 400, status, json: async () => body ?? {} }) as unknown as Response;
  const binary = (bytes: Uint8Array) =>
    ({ ok: true, status: 200, headers: { get: () => 'image/jpeg' }, arrayBuffer: async () => bytes.slice().buffer, json: async () => ({}) }) as unknown as Response;
  const session = (u: User) => { const t = `tok${++n}`; sessions.set(t, u.id); return { token: t, user: { id: u.id, email: u.email, name: u.name, google: u.google, createdAt: u.createdAt } }; };
  const CDN = 'https://cdn.test/';
  const cdnUrl = (uid: string, path: string) => `${CDN}${uid}/${encodeURIComponent(path)}`;

  const fetchFn = jest.fn(async (url: string, rawInit?: Init) => {
    const init = rawInit ?? {};
    // A download of an already-uploaded photo: a plain CDN fetch, not an API call.
    if (url.startsWith(CDN)) {
      const [uid, encPath] = url.slice(CDN.length).split('/');
      const rec = uid && encPath ? media.get(`${uid}:${decodeURIComponent(encPath)}`) : undefined;
      return rec ? binary(rec.bytes) : json(404);
    }
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    const uid = sessions.get((init.headers?.Authorization ?? '').replace('Bearer ', ''));
    if (path === '/auth/signup') {
      if ([...users.values()].some((u) => u.email === body.email)) return json(409, { error: 'email_taken', message: 'taken' });
      const u: User = { id: `u${++n}`, email: body.email, name: body.name ?? '', password: body.password, google: false, createdAt: 1 };
      users.set(u.id, u);
      return json(201, session(u));
    }
    if (path === '/auth/login') {
      const u = [...users.values()].find((x) => x.email === body.email && x.password === body.password);
      return u ? json(200, session(u)) : json(401, { error: 'bad_credentials', message: 'no' });
    }
    if (!uid) return json(401, { error: 'unauthorized', message: 'Sign in' });
    if (path === '/auth/me') return json(200, { user: users.get(uid) });
    if (path === '/auth/logout') { for (const [k, v] of sessions) if (v === uid) sessions.delete(k); return json(204); }
    if (path === '/sync') return json(200, { stores: [...docs.entries()].filter(([k]) => k.startsWith(`${uid}:`)).map(([k, d]) => ({ name: k.split(':')[1], rev: d.rev, updatedAt: d.updatedAt })) });
    const m = path.match(/^\/sync\/([a-z]+)$/);
    if (m) {
      const key = `${uid}:${m[1]}`;
      const cur = docs.get(key);
      if (init.method === 'GET') return cur ? json(200, { name: m[1], ...cur }) : json(404, { error: 'not_found', message: 'none' });
      if ((cur?.rev ?? null) !== body.baseRev) return json(409, { error: 'conflict', message: 'conflict', ...(cur ? { name: m[1], ...cur } : {}) });
      const next = { rev: (cur?.rev ?? 0) + 1, data: JSON.parse(JSON.stringify(body.data)), updatedAt: Date.now() };
      docs.set(key, next);
      return json(200, { rev: next.rev, updatedAt: next.updatedAt });
    }
    const direct = path.match(/^\/media\/([^/]+)\/bytes$/);
    if (direct) {
      const rec = media.get(`${uid}:${decodeURIComponent(direct[1]!)}`);
      return rec ? binary(rec.bytes) : json(404, { error: 'not_found', message: 'none' });
    }
    const mm = path.match(/^\/media\/(.+)$/);
    if (mm) {
      const p = decodeURIComponent(mm[1]);
      const mkey = `${uid}:${p}`;
      if (init.method === 'GET' || init.method === undefined) {
        const rec = media.get(mkey);
        return rec ? json(200, { url: cdnUrl(uid, p), mime: rec.mime, bytes: rec.bytes.length, updatedAt: rec.updatedAt }) : json(404, { error: 'not_found', message: 'none' });
      }
      if (init.method === 'PUT') {
        const bytes = init.body instanceof Uint8Array ? init.body : new Uint8Array(0);
        media.set(mkey, { bytes, mime: init.headers?.['Content-Type'] ?? 'application/octet-stream', updatedAt: Date.now() });
        return json(200, { url: cdnUrl(uid, p) });
      }
      if (init.method === 'DELETE') { media.delete(mkey); return json(204); }
    }
    if (path === '/account' && init.method === 'DELETE') {
      users.delete(uid);
      for (const k of [...docs.keys()]) if (k.startsWith(`${uid}:`)) docs.delete(k);
      for (const k of [...media.keys()]) if (k.startsWith(`${uid}:`)) media.delete(k);
      return json(204);
    }
    return json(404, { error: 'not_found', message: path });
  });
  return { fetchFn, users, docs, media, sessions };
}
