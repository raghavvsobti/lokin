import type { Raw } from './deep';
import { newId, type Id } from './id';
import { formatTime } from './format';
import { DAY_MS, dayKey, diffDays, MIN_MS, minOf, type Day, type Ms } from './time';
import { getEnv } from './notify/env';
import { isKind, type PingKind as NotifyKind } from './notify/kinds';
import { usePings } from './notify/pings';
import type { BaseRecord } from './record';
import { persisted } from './store';

/**
 * @deprecated The ten kinds of the old Pings screen. Use `PingKind` from `@/lib/notify`.
 * Kept so screens written before D12 still compile.
 */
export type PingKind = 'manifest' | 'wish' | 'medicine' | 'water' | 'streak' | 'refill' | 'sip' | 'recap' | 'squad' | 'cards';

/** One delivered ping or in-app event in the Notifications list. */
export type InboxItem = BaseRecord & {
  /** The request key, or `app:<id>` for in-app items. */
  key: string;
  fireAt: Ms;
  kind: NotifyKind;
  title: string;
  body: string;
  /** Artboard route name. */
  to: string;
  params?: Record<string, string>;
  receivedAt: Ms;
  readAt: Ms | null;
  openedAt: Ms | null;
  source: 'delivered' | 'tray' | 'backfill' | 'app';
  /** @deprecated Derived from `readAt`. Old screens read it. */
  read?: boolean;
  /** @deprecated Display time such as `9:40 pm`. Use `receivedAt`. */
  when?: string;
  /** @deprecated Use `dayBucket`. */
  earlier?: boolean;
};

/** What the inbox saves. */
export type InboxData = { items: InboxItem[] };

declare module './store' {
  interface StoreDataMap {
    inbox: InboxData;
  }
}

type InboxActions = {
  /** @deprecated Use `inboxAdd`. */
  push: (i: { kind: PingKind | NotifyKind; title: string; body: string; when?: string; to: string }) => void;
  /** @deprecated Use the exported `markRead`. */
  markRead: (id: Id) => void;
  /** @deprecated Use the exported `markAllRead`. */
  markAllRead: () => void;
};

const CAP = 200;
const KEEP_REMOVED_MS = 30 * DAY_MS;
/** Two sightings of one ping (listener, tray, ledger) count as one when their times are this close. */
const SAME_FIRE_MS = 2 * MIN_MS;

/** The six sample items of the first build, dropped by id in v2 (D6). */
const V1_SEED_IDS: ReadonlySet<string> = new Set(['a', 'b', 'c', 'd', 'e', 'f']);

type V1Item = { id: string; kind: string; title: string; body: string; when?: string; to: string; read?: boolean };

const kindFromV1 = (k: string): NotifyKind => (k === 'streak' ? 'habit' : isKind(k) ? k : 'brief');

/** Upgrade the saved v1 inbox: drop the sample items, keep everything the app pushed. */
export function migrateInbox(saved: unknown, at: Ms): InboxData {
  const old = ((saved as { items?: V1Item[] } | null)?.items ?? []).filter((i) => !V1_SEED_IDS.has(i.id));
  return {
    items: old.map((i) => ({
      id: i.id, createdAt: at, updatedAt: at, deletedAt: null,
      key: `app:${i.id}`, fireAt: at, kind: kindFromV1(i.kind), title: i.title, body: i.body, to: i.to,
      receivedAt: at, readAt: i.read ? at : null, openedAt: null, source: 'app' as const, read: Boolean(i.read), when: i.when,
    })),
  };
}

const nowMs = (): Ms => getEnv().now();

/** The Notifications list. Store `inbox`, local only. */
export const useInbox = persisted('inbox', {
  version: 2,
  empty: (): InboxData => ({ items: [] }),
  sync: 'local',
  migrations: { 2: (old: Raw, ctx) => migrateInbox(old, ctx.now) as unknown as Raw },
  actions: (): InboxActions => ({
    push: (i) => {
      const kind = i.kind === 'streak' ? 'habit' : i.kind;
      inboxAdd({ key: `app:${newId()}`, fireAt: nowMs(), kind, title: i.title, body: i.body, to: i.to, source: 'app', when: i.when });
    },
    markRead: (id) => markRead(id),
    markAllRead: () => markAllRead(),
  }),
});

const patch = (fn: (items: InboxItem[], at: Ms) => InboxItem[]): void => {
  useInbox.setState((s) => ({ items: fn(s.items, nowMs()) }));
};

/**
 * Add an item. Returns null when the same ping is already there or its kind is
 * switched off. Keeps 200 live items and purges removed ones after 30 days.
 */
export function inboxAdd(i: Omit<InboxItem, keyof BaseRecord | 'readAt' | 'openedAt' | 'receivedAt'> & { receivedAt?: Ms }): InboxItem | null {
  const at = nowMs();
  if (!usePings.getState().on[i.kind]) return null;
  const current = useInbox.getState().items;
  if (current.some((x) => x.key === i.key && Math.abs(x.fireAt - i.fireAt) < SAME_FIRE_MS)) return null;
  const item: InboxItem = {
    ...i, id: newId(), createdAt: at, updatedAt: at, deletedAt: null,
    receivedAt: i.receivedAt ?? at, readAt: null, openedAt: null, read: false, when: i.when ?? formatTime(minOf(at, getEnv().tz()), '12h'),
  };
  const kept = current.filter((x) => x.deletedAt === null || at - x.deletedAt <= KEEP_REMOVED_MS);
  const next = [item, ...kept];
  const live = next.filter((x) => x.deletedAt === null);
  const drop = new Set(live.length > CAP ? [...live].sort((a, b) => a.receivedAt - b.receivedAt).slice(0, live.length - CAP).map((x) => x.id) : []);
  useInbox.setState({ items: next.filter((x) => !drop.has(x.id)) });
  return item;
}

const read = (x: InboxItem, at: Ms): InboxItem => (x.readAt === null ? { ...x, readAt: at, read: true, updatedAt: at } : x);

/** Mark one item read. */
export function markRead(id: Id): void {
  patch((items, at) => items.map((x) => (x.id === id ? read(x, at) : x)));
}

/** Mark every live item read. */
export function markAllRead(): void {
  patch((items, at) => items.map((x) => (x.deletedAt === null ? read(x, at) : x)));
}

/** Mark one item opened (and read). */
export function markOpened(id: Id): void {
  patch((items, at) => items.map((x) => (x.id === id ? { ...read(x, at), openedAt: x.openedAt ?? at } : x)));
}

/** Mark the newest item with this key opened. When `fireAt` is given, it must be the same ping. */
export function markOpenedByKey(key: string, fireAt: Ms | null): void {
  const hit = useInbox.getState().items.find((x) => x.key === key && x.deletedAt === null && (fireAt === null || Math.abs(x.fireAt - fireAt) < SAME_FIRE_MS));
  if (hit) markOpened(hit.id);
}

/** Soft delete one item. */
export function removeItem(id: Id): void {
  patch((items, at) => items.map((x) => (x.id === id ? { ...x, deletedAt: at, updatedAt: at } : x)));
}

/** Undo `removeItem`. */
export function unremoveItem(id: Id): void {
  patch((items, at) => items.map((x) => (x.id === id ? { ...x, deletedAt: null, updatedAt: at } : x)));
}

/** Soft delete every live item. */
export function clearAll(): void {
  patch((items, at) => items.map((x) => (x.deletedAt === null ? { ...x, deletedAt: at, updatedAt: at } : x)));
}

/** Live items with no `readAt`. Feeds the `inbox.unread` stat. */
export function selectUnread(s: { items: readonly InboxItem[] }): number {
  return s.items.filter((x) => x.deletedAt === null && x.readAt === null).length;
}

/** Which group of the Notifications list an item belongs in, by the day it arrived. */
export function dayBucket(i: InboxItem, today: Day): 'today' | 'yesterday' | 'week' | 'earlier' {
  const age = diffDays(dayKey(i.receivedAt, getEnv().tz()), today);
  if (age <= 0) return 'today';
  if (age === 1) return 'yesterday';
  return age <= 6 ? 'week' : 'earlier';
}
