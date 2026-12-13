import { persisted } from '@/lib/store';

import type { BoostCfg } from './logic';

export type BoostData = BoostCfg;

declare module '@/lib/store' {
  interface StoreDataMap {
    boost: BoostData;
  }
}

/** Two lines a day between 9 am and 9 pm, on from the start. */
export const empty = (): BoostData => ({ on: true, perDay: 2, start: 540, end: 1260 });

/** Sample data turns it up to three a day, so the demo shows the setting in use. */
export const seed = (): BoostData => ({ ...empty(), perDay: 3 });

export const useBoost = persisted('boost', {
  version: 2,
  empty,
  seed,
  actions: (set) => ({
    setCfg: (p: Partial<BoostCfg>) => set((s) => ({ on: s.on, perDay: s.perDay, start: s.start, end: s.end, ...p })),
  }),
});
