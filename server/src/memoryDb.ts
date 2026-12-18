import { DuplicateError, type Db, type MediaRec, type SessionRec, type StoreRec, type UserRec } from './repo';

/** In-memory repositories: used by tests and by local dev without MongoDB. */
export function createMemoryDb(): Db {
  const users = new Map<string, UserRec>();
  const sessions = new Map<string, SessionRec>();
  const stores = new Map<string, StoreRec>();
  const media = new Map<string, MediaRec>();
  const key = (userId: string, name: string) => `${userId}\u0000${name}`;
  const clone = <T>(v: T): T => structuredClone(v);

  const clash = (u: Pick<UserRec, 'id' | 'email' | 'googleSub'>) => {
    for (const o of users.values()) {
      if (o.id === u.id) continue;
      if (o.email === u.email) return true;
      if (u.googleSub && o.googleSub === u.googleSub) return true;
    }
    return false;
  };

  return {
    users: {
      async create(user) {
        if (clash(user)) throw new DuplicateError();
        users.set(user.id, clone(user));
      },
      async findById(id) {
        const u = users.get(id);
        return u ? clone(u) : null;
      },
      async findByEmail(email) {
        for (const u of users.values()) if (u.email === email) return clone(u);
        return null;
      },
      async findByGoogleSub(sub) {
        for (const u of users.values()) if (u.googleSub === sub) return clone(u);
        return null;
      },
      async update(id, patch) {
        const u = users.get(id);
        if (!u) return;
        const next = { ...u, ...patch };
        if (clash(next)) throw new DuplicateError();
        users.set(id, next);
      },
      async delete(id) {
        users.delete(id);
      },
    },
    sessions: {
      async create(s) {
        if (sessions.has(s.tokenHash)) throw new DuplicateError();
        sessions.set(s.tokenHash, clone(s));
      },
      async findByTokenHash(h) {
        const s = sessions.get(h);
        return s ? clone(s) : null;
      },
      async setExpiry(h, expiresAt) {
        const s = sessions.get(h);
        if (s) s.expiresAt = expiresAt;
      },
      async delete(h) {
        sessions.delete(h);
      },
      async deleteByUser(userId) {
        for (const [h, s] of sessions) if (s.userId === userId) sessions.delete(h);
      },
    },
    stores: {
      async list(userId) {
        return [...stores.values()]
          .filter((s) => s.userId === userId)
          .map((s) => ({ name: s.name, rev: s.rev, updatedAt: s.updatedAt }))
          .sort((a, b) => a.name.localeCompare(b.name));
      },
      async get(userId, name) {
        const s = stores.get(key(userId, name));
        return s ? clone(s) : null;
      },
      async create(userId, name, data, now) {
        const k = key(userId, name);
        if (stores.has(k)) return null;
        const doc: StoreRec = { userId, name, rev: 1, data: clone(data), updatedAt: now };
        stores.set(k, doc);
        return clone(doc);
      },
      async update(userId, name, baseRev, data, now) {
        const cur = stores.get(key(userId, name));
        if (!cur || cur.rev !== baseRev) return null;
        cur.rev += 1;
        cur.data = clone(data);
        cur.updatedAt = now;
        return clone(cur);
      },
      async deleteByUser(userId) {
        for (const [k, s] of stores) if (s.userId === userId) stores.delete(k);
      },
    },
    media: {
      async get(userId, path) {
        const m = media.get(key(userId, path));
        return m ? clone(m) : null;
      },
      async put(rec) {
        media.set(key(rec.userId, rec.path), clone(rec));
      },
      async remove(userId, path) {
        media.delete(key(userId, path));
      },
      async listByUser(userId) {
        return [...media.values()].filter((m) => m.userId === userId).map(clone);
      },
      async deleteByUser(userId) {
        for (const [k, m] of media) if (m.userId === userId) media.delete(k);
      },
    },
    async ping() {},
    async close() {},
  };
}
