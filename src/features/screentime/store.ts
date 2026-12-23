import { isV3 } from '@/features/learn-shape';
import { seedId } from '@/lib/id';
import { create, type BaseRecord } from '@/lib/record';
import { dropSeedStep, persisted } from '@/lib/store';
import { addDays, now, type Day, type Ms } from '@/lib/time';

import { toRows, type AppUse } from './logic';

/**
 * Screen time needs Android's Usage Access, which needs a native module this build does not include (P3).
 * Until then Betterish shows no usage numbers at all. The store keeps the shapes P3 fills, and any limits typed before.
 */
export type AppUsageDay = BaseRecord & { day: Day; pkg: string; label: string; category: string; ms: number; source: 'usage-access' };
export type AppLimit = BaseRecord & { pkg: string; minutes: number; lastAlertDay: Day | null };

export type ScreenTimeActions = {
  /** Replace one day's usage with what the phone just reported. Keeps the last 30 days. */
  putDay: (day: Day, apps: readonly AppUse[]) => void;
  setAccess: (access: ScreenTimeData['sync']['access']) => void;
  /** One limit per app or kind of app. Saving again changes its minutes. */
  setLimit: (pkg: string, minutes: number) => void;
  removeLimit: (id: string) => void;
  /** Remember that these limits were announced on `day`, so they do not repeat that day. */
  markAlerted: (ids: readonly string[], day: Day) => void;
};

export type ScreenTimeData = { usage: AppUsageDay[]; limits: AppLimit[]; sync: { lastSyncedDay: Day | null; access: 'unsupported' | 'needsAccess' | 'granted' | 'revoked' } };

declare module '@/lib/store' {
  interface StoreDataMap {
    screentime: ScreenTimeData;
  }
}

/** A fresh install: no usage, no limits. */
export const empty = (): ScreenTimeData => ({ usage: [], limits: [], sync: { lastSyncedDay: null, access: 'needsAccess' } });

/**
 * The artboard's two limits (Video 1 hour, Games 30 minutes). They stay hidden until P3. The artboard's
 * sample usage day is not shipped: no feature shows sample screen time (D31).
 */
export const seed = (at: Ms): ScreenTimeData => ({
  ...empty(),
  limits: [
    create<AppLimit>({ id: seedId('screentime', 'video'), pkg: 'Video', minutes: 60, lastAlertDay: null }, at),
    create<AppLimit>({ id: seedId('screentime', 'games'), pkg: 'Games', minutes: 30, lastAlertDay: null }, at),
  ],
});

export const useScreenTime = persisted('screentime', {
  version: 3,
  empty,
  seed,
  migrations: {
    2: dropSeedStep(() => seed(now()), empty, ['createdAt', 'updatedAt']),
    // v2 kept sample usage by category and limits by category name. The usage was a sample day and goes. Limits stay, hidden.
    3: (old, ctx) => {
      if (isV3(old)) return old as never;
      const limits = old.limits && typeof old.limits === 'object' ? (old.limits as Record<string, number>) : {};
      return {
        ...empty(),
        limits: Object.entries(limits).map(([pkg, minutes]) => ({
          id: `limit-${pkg}`, createdAt: ctx.now, updatedAt: ctx.now, deletedAt: null, pkg, minutes: Number(minutes), lastAlertDay: null,
        })),
      } as never;
    },
  },
  actions: (set): ScreenTimeActions => ({
    putDay: (day, apps) => set((s) => {
      const keep = addDays(day, -30);
      const others = s.usage.filter((r) => r.day !== day && r.day > keep);
      const fresh = toRows(day, apps).map((r) => create<AppUsageDay>({ ...r, id: `use:${day}:${r.pkg}` }));
      return { usage: [...others, ...fresh], sync: { ...s.sync, lastSyncedDay: day, access: 'granted' } };
    }),
    setAccess: (access) => set((s) => (s.sync.access === access ? {} : { sync: { ...s.sync, access } })),
    setLimit: (pkg, minutes) => set((s) => {
      const old = s.limits.find((l) => l.pkg === pkg && l.deletedAt === null);
      if (old) return { limits: s.limits.map((l) => (l === old ? { ...l, minutes, updatedAt: now() } : l)) };
      return { limits: [...s.limits, create<AppLimit>({ pkg, minutes, lastAlertDay: null })] };
    }),
    markAlerted: (ids, day) => set((s) => ({ limits: s.limits.map((l) => (ids.includes(l.id) ? { ...l, lastAlertDay: day } : l)) })),
    removeLimit: (id) => set((s) => ({ limits: s.limits.map((l) => (l.id === id ? { ...l, deletedAt: now(), updatedAt: now() } : l)) })),
  }),
});

/** 160 -> "2h 40m", 41 -> "41m". */
export function hm(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** Where the screen stands: no Android, no access yet, or reading. */
export type Availability = 'web' | 'needsAccess' | 'granted';

