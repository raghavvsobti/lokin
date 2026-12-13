/** A tiny in-memory copy of the lokin API (docs/API.md) behind a fake fetch, for app tests. */
type Doc = { rev: number; data: unknown; updatedAt: number };
type User = { id: string; email: string; name: string; password?: string; google: boolean; createdAt: number };

export function fakeServer() {
  const users = new Map<string, User>();
  const sessions = new Map<string, string>();
  const docs = new Map<string, Doc>(); // `${userId}:${name}`
  let n = 0;
  const json = (status: number, body?: unknown) => ({ ok: status < 400, status, json: async () => body ?? {} }) as unknown as Response;
  const session = (u: User) => { const t = `tok${++n}`; sessions.set(t, u.id); return { token: t, user: { id: u.id, email: u.email, name: u.name, google: u.google, createdAt: u.createdAt } }; };

  const fetchFn = jest.fn(async (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => {
    const path = url.replace(/^https?:\/\/[^/]+/, '');
    const body = init.body ? JSON.parse(init.body) : undefined;
    const uid = sessions.get((init.headers.Authorization ?? '').replace('Bearer ', ''));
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
    if (path === '/account' && init.method === 'DELETE') { users.delete(uid); for (const k of [...docs.keys()]) if (k.startsWith(`${uid}:`)) docs.delete(k); return json(204); }
    return json(404, { error: 'not_found', message: path });
  });
  return { fetchFn, users, docs, sessions };
}
