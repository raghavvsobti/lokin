import type { Raw } from '../deep';
import { persisted } from '../store';
import { ALL_KINDS, KINDS, PING_ROWS, type PingKind, type PingRowId } from './kinds';
import type { Min } from './types';

declare module '../store' {
  interface StoreDataMap {
    pings: PingsData;
  }
}

/** On or off per kind. `streak` mirrors `habit` for screens that predate D12. */
export type PingsOn = Record<PingKind, boolean> & { /** @deprecated Use `habit`. */ streak: boolean };

/** What the Pings screen edits. */
export type PingsData = {
  on: PingsOn;
  briefOn: boolean;
  /** Morning brief time. */
  briefMin: Min;
  nightOn: boolean;
  /** Night brief time. */
  nightMin: Min;
  /** false: medicine and wish show `publicTitle` on the lock screen. */
  showOnLock: boolean;
};

/** What the Pings switches can do. */
export type PingsActions = {
  setRow: (id: PingRowId, on: boolean) => void;
  set: (p: Partial<PingsData>) => void;
  /** @deprecated Use `setRow`. */
  toggle: (k: PingKind | 'streak') => void;
};

const mirror = (on: Record<PingKind, boolean>): PingsOn => ({ ...on, streak: on.habit });

const defaultOn = (): Record<PingKind, boolean> => Object.fromEntries(ALL_KINDS.map((k) => [k, KINDS[k].defaultOn])) as Record<PingKind, boolean>;

const initial = (): PingsData => ({ on: mirror(defaultOn()), briefOn: true, briefMin: 420, nightOn: true, nightMin: 1290, showOnLock: false });

/** Where each v1 switch lands in v2 (D12). */
const FROM_V1: Record<string, readonly PingKind[]> = {
  streak: ['habit'],
  refill: ['refill', 'gadget', 'car', 'home', 'vault'],
  squad: ['squad', 'calendar'],
  cards: ['cards', 'words', 'learn'],
};

/** Upgrade v1 pings to v2. Kinds the old screen never had keep their defaults. */
export function migratePings(saved: unknown): PingsData {
  const base = initial();
  const v1 = ((saved as { on?: Record<string, boolean> } | null)?.on ?? {});
  const on = defaultOn();
  for (const [old, value] of Object.entries(v1)) {
    if (typeof value !== 'boolean') continue;
    for (const kind of FROM_V1[old] ?? (old in on ? [old as PingKind] : [])) on[kind] = value;
  }
  return { ...base, on: mirror(on) };
}

/** The Pings switches. Store `pings`, local to this phone. */
export const usePings = persisted('pings', {
  version: 2,
  empty: initial,
  sync: 'local',
  migrations: { 2: (old: Raw) => migratePings(old) as unknown as Raw },
  actions: (set): PingsActions => ({
    setRow: (id, on) => set((s) => {
      const next: Record<PingKind, boolean> = { ...s.on };
      for (const kind of PING_ROWS.find((r) => r.id === id)?.kinds ?? []) next[kind] = on;
      return { on: mirror(next) };
    }),
    set: (p) => set((s) => ({ ...p, on: mirror(p.on ?? s.on) })),
    toggle: (k) => set((s) => {
      const kind: PingKind = k === 'streak' ? 'habit' : k;
      return { on: mirror({ ...s.on, [kind]: !s.on[kind] }) };
    }),
  }),
});
