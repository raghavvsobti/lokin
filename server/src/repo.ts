export interface UserRec {
  id: string;
  email: string;
  name: string;
  passwordHash?: string;
  googleSub?: string;
  /** ms since epoch */
  createdAt: number;
}

export interface SessionRec {
  tokenHash: string;
  userId: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface StoreRec {
  userId: string;
  name: string;
  rev: number;
  data: Record<string, unknown>;
  /** ms since epoch */
  updatedAt: number;
}

export class DuplicateError extends Error {
  constructor() {
    super('duplicate');
    this.name = 'DuplicateError';
  }
}

export interface UsersRepo {
  /** Throws DuplicateError when the email or googleSub is taken. */
  create(user: UserRec): Promise<void>;
  findById(id: string): Promise<UserRec | null>;
  findByEmail(email: string): Promise<UserRec | null>;
  findByGoogleSub(sub: string): Promise<UserRec | null>;
  /** Throws DuplicateError on unique clashes. */
  update(id: string, patch: Partial<Pick<UserRec, 'name' | 'googleSub' | 'passwordHash'>>): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface SessionsRepo {
  create(session: SessionRec): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<SessionRec | null>;
  setExpiry(tokenHash: string, expiresAt: Date): Promise<void>;
  delete(tokenHash: string): Promise<void>;
  deleteByUser(userId: string): Promise<void>;
}

export type StoreMeta = Pick<StoreRec, 'name' | 'rev' | 'updatedAt'>;

export interface StoresRepo {
  list(userId: string): Promise<StoreMeta[]>;
  get(userId: string, name: string): Promise<StoreRec | null>;
  /** Insert rev 1. Returns null when a doc already exists. */
  create(userId: string, name: string, data: Record<string, unknown>, now: number): Promise<StoreRec | null>;
  /** Update only when the stored rev equals baseRev. Returns the new doc, or null on mismatch. */
  update(
    userId: string,
    name: string,
    baseRev: number,
    data: Record<string, unknown>,
    now: number,
  ): Promise<StoreRec | null>;
  deleteByUser(userId: string): Promise<void>;
}

export interface Db {
  users: UsersRepo;
  sessions: SessionsRepo;
  stores: StoresRepo;
  ping(): Promise<void>;
  close(): Promise<void>;
}
