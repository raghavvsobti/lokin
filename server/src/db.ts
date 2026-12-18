import { MongoClient, type Collection } from 'mongodb';
import { DuplicateError, type Db, type MediaRec, type SessionRec, type StoreRec, type UserRec } from './repo';

interface UserDoc {
  _id: string;
  email: string;
  name: string;
  passwordHash?: string;
  googleSub?: string;
  createdAt: number;
}
interface SessionDoc {
  _id: string;
  tokenHash: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
}
interface StoreDoc {
  _id: string;
  userId: string;
  name: string;
  rev: number;
  data: Record<string, unknown>;
  updatedAt: number;
}
interface MediaDoc {
  _id: string;
  userId: string;
  path: string;
  publicId: string;
  url: string;
  mime: string;
  bytes: number;
  updatedAt: number;
}

function isDuplicate(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: number }).code === 11000;
}

const toUser = (d: UserDoc): UserRec => {
  const { _id, ...rest } = d;
  return { id: _id, ...rest };
};
const toStore = (d: StoreDoc): StoreRec => ({
  userId: d.userId,
  name: d.name,
  rev: d.rev,
  data: d.data,
  updatedAt: d.updatedAt,
});
const toMedia = (d: MediaDoc): MediaRec => ({
  userId: d.userId, path: d.path, publicId: d.publicId, url: d.url, mime: d.mime, bytes: d.bytes, updatedAt: d.updatedAt,
});

export async function connectMongo(uri: string, dbName: string): Promise<Db> {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
  await client.connect();
  const db = client.db(dbName);
  const users: Collection<UserDoc> = db.collection('users');
  const sessions: Collection<SessionDoc> = db.collection('sessions');
  const stores: Collection<StoreDoc> = db.collection('stores');
  const media: Collection<MediaDoc> = db.collection('media');

  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    users.createIndex({ googleSub: 1 }, { unique: true, sparse: true }),
    sessions.createIndex({ tokenHash: 1 }, { unique: true }),
    sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    sessions.createIndex({ userId: 1 }),
    stores.createIndex({ userId: 1, name: 1 }, { unique: true }),
    media.createIndex({ userId: 1, path: 1 }, { unique: true }),
  ]);

  return {
    users: {
      async create(u) {
        const doc: UserDoc = { _id: u.id, email: u.email, name: u.name, createdAt: u.createdAt };
        if (u.passwordHash) doc.passwordHash = u.passwordHash;
        if (u.googleSub) doc.googleSub = u.googleSub; // omit when absent: sparse index
        try {
          await users.insertOne(doc);
        } catch (e) {
          if (isDuplicate(e)) throw new DuplicateError();
          throw e;
        }
      },
      async findById(id) {
        const d = await users.findOne({ _id: id });
        return d ? toUser(d) : null;
      },
      async findByEmail(email) {
        const d = await users.findOne({ email });
        return d ? toUser(d) : null;
      },
      async findByGoogleSub(sub) {
        const d = await users.findOne({ googleSub: sub });
        return d ? toUser(d) : null;
      },
      async update(id, patch) {
        const set: Partial<UserDoc> = {};
        if (patch.name !== undefined) set.name = patch.name;
        if (patch.googleSub !== undefined) set.googleSub = patch.googleSub;
        if (patch.passwordHash !== undefined) set.passwordHash = patch.passwordHash;
        if (Object.keys(set).length === 0) return;
        try {
          await users.updateOne({ _id: id }, { $set: set });
        } catch (e) {
          if (isDuplicate(e)) throw new DuplicateError();
          throw e;
        }
      },
      async delete(id) {
        await users.deleteOne({ _id: id });
      },
    },
    sessions: {
      async create(s: SessionRec) {
        try {
          await sessions.insertOne({ _id: s.tokenHash, ...s });
        } catch (e) {
          if (isDuplicate(e)) throw new DuplicateError();
          throw e;
        }
      },
      async findByTokenHash(h) {
        const d = await sessions.findOne({ tokenHash: h });
        return d ? { tokenHash: d.tokenHash, userId: d.userId, createdAt: d.createdAt, expiresAt: d.expiresAt } : null;
      },
      async setExpiry(h, expiresAt) {
        await sessions.updateOne({ tokenHash: h }, { $set: { expiresAt } });
      },
      async delete(h) {
        await sessions.deleteOne({ tokenHash: h });
      },
      async deleteByUser(userId) {
        await sessions.deleteMany({ userId });
      },
    },
    stores: {
      async list(userId) {
        const docs = await stores
          .find({ userId }, { projection: { name: 1, rev: 1, updatedAt: 1 } })
          .sort({ name: 1 })
          .toArray();
        return docs.map((d) => ({ name: d.name, rev: d.rev, updatedAt: d.updatedAt }));
      },
      async get(userId, name) {
        const d = await stores.findOne({ userId, name });
        return d ? toStore(d) : null;
      },
      async create(userId, name, data, now) {
        const doc: StoreDoc = { _id: `${userId}:${name}`, userId, name, rev: 1, data, updatedAt: now };
        try {
          await stores.insertOne(doc);
        } catch (e) {
          if (isDuplicate(e)) return null;
          throw e;
        }
        return toStore(doc);
      },
      async update(userId, name, baseRev, data, now) {
        const d = await stores.findOneAndUpdate(
          { userId, name, rev: baseRev },
          { $set: { data, updatedAt: now }, $inc: { rev: 1 } },
          { returnDocument: 'after' },
        );
        return d ? toStore(d) : null;
      },
      async deleteByUser(userId) {
        await stores.deleteMany({ userId });
      },
    },
    media: {
      async get(userId, path) {
        const d = await media.findOne({ userId, path });
        return d ? toMedia(d) : null;
      },
      async put(rec) {
        await media.updateOne(
          { userId: rec.userId, path: rec.path },
          { $set: { publicId: rec.publicId, url: rec.url, mime: rec.mime, bytes: rec.bytes, updatedAt: rec.updatedAt } },
          { upsert: true },
        );
      },
      async remove(userId, path) {
        await media.deleteOne({ userId, path });
      },
      async listByUser(userId) {
        return (await media.find({ userId }).toArray()).map(toMedia);
      },
      async deleteByUser(userId) {
        await media.deleteMany({ userId });
      },
    },
    async ping() {
      await db.command({ ping: 1 });
    },
    async close() {
      await client.close();
    },
  };
}
