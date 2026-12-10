import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { storage } from '../storage';
import type { PingKind } from './kinds';
import type { Ms } from './types';

/** What the engine remembers about one scheduled OS notification. */
export type LedgerRow = {
  key: string;
  kind: PingKind;
  title: string;
  body: string;
  to: string;
  params?: Record<string, string>;
  /** Hash of trigger, text, channel and data. */
  fingerprint: string;
  /** The next time this identifier fires. */
  nextFireAt: Ms;
  scheduledAt: Ms;
};

/** The saved ledger. */
export type LedgerData = { rows: Record<string, LedgerRow>; lastRunAt: Ms | null };

/** The ledger a fresh install has. */
export const emptyLedger = (): LedgerData => ({ rows: {}, lastRunAt: null });

/**
 * OS identifier to row, saved under `lokin.notifyLedger`. It is device state, not user data, so it
 * is not a registered store: it never counts as data for the demo switch and never syncs.
 * `eraseThisPhone` removes the key. Cancelling clears it through `cancelAll`.
 */
export const useLedger = create<LedgerData>()(
  persist(emptyLedger, {
    name: 'lokin.notifyLedger',
    version: 1,
    storage: createJSONStorage(() => ({
      getItem: (k) => storage.get(k),
      setItem: (k, v) => storage.set(k, v),
      removeItem: (k) => storage.remove(k),
    })),
  }),
);
