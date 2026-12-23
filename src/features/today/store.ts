import { create } from '@/lib/record';
import { dropSeedStep, persisted, type Migration, type Full } from '@/lib/store';
import { dayKey, type Day } from '@/lib/time';
import type { BaseRecord } from '@/lib/record';
import type { Mode } from '@/features/habits/types';
import { addDays, today as todayKey } from './dates';

export const MODE_ENDS = ['Tonight', 'Tomorrow night', 'In 3 days', 'In a week', 'Pick a date'] as const;
export type ModeEnd = (typeof MODE_ENDS)[number];
const END_DAYS: Record<ModeEnd, number> = { Tonight: 0, 'Tomorrow night': 1, 'In 3 days': 2, 'In a week': 6, 'Pick a date': 0 };

export type { BriefLog, TodayData } from './types';
import type { BriefLog, TodayData } from './types';

type TodayActions = {
  setMode: (m: Mode) => void;
  setModeEnd: (e: ModeEnd) => void;
  /** End the mode on a chosen day (today or later). */
  setModeUntil: (day: Day) => void;
  /** Record that a Brief part was closed today. Once per part and day. */
  logBrief: (part: BriefLog['part'], day?: Day) => void;
  /** Record that the flame confetti went off on this day. */
  markBurst: (day: Day) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    today: TodayData;
  }
}

function spread(mode: Mode, end: ModeEnd, prev: Record<string, Mode>, until?: string) {
  const now = todayKey();
  const days = { ...prev };
  for (const k of Object.keys(days)) if (k >= now) delete days[k];
  const last = end === 'Pick a date' ? (until && until >= now ? until : now) : addDays(now, END_DAYS[end]);
  if (mode !== 'Normal') for (let k = now; k <= last; k = addDays(k, 1)) days[k] = mode;
  return { modeDays: days, modeUntil: last };
}

/** A fresh install: a normal day, no mode set. */
export const empty = (): Full<TodayData> => ({ mode: 'Normal', modeEnd: 'Tonight', modeUntil: '', modeDays: {}, briefLogs: [], burstDay: undefined });

/** The Main artboard: a normal day that ends tonight. */
export const seed = (): TodayData => ({ mode: 'Normal', modeEnd: 'Tonight', modeUntil: todayKey(), modeDays: {}, briefLogs: [] });

const dropSample = dropSeedStep(seed, empty);

/**
 * v1 to v2. The central step removes `modeUntil` when it is a date (every date looks like the
 * sample's), which would end a Sick or Travel mode set in v1. Rebuild it from the mode's days.
 */
export const migrateTodayV1: Migration = (old, ctx) => {
  const out = dropSample(old, ctx);
  const mode = out.mode as Mode | undefined;
  if (mode && mode !== 'Normal' && typeof out.modeUntil !== 'string') {
    const days = Object.entries((out.modeDays ?? {}) as Record<string, Mode>).filter(([, m]) => m === mode).map(([k]) => k).sort();
    if (days.length) out.modeUntil = days[days.length - 1];
  }
  return out;
};

export const useToday = persisted('today', {
  version: 2,
  // One full-screen celebration a day on each phone.
  local: ['burstDay'],
  empty,
  seed,
  migrations: { 2: migrateTodayV1 },
  actions: (set): TodayActions => ({
    setMode: (mode) => set((s) => ({ mode, ...spread(mode, s.modeEnd, s.modeDays, s.modeUntil) })),
    setModeEnd: (modeEnd) => set((s) => ({ modeEnd, ...spread(s.mode, modeEnd, s.modeDays, s.modeUntil) })),
    setModeUntil: (day) => set((s) => ({ modeEnd: 'Pick a date' as const, ...spread(s.mode, 'Pick a date', s.modeDays, day) })),
    markBurst: (day) => set({ burstDay: day }),
    logBrief: (part, day = dayKey()) =>
      set((s) => (s.briefLogs.some((b) => b.deletedAt === null && b.day === day && b.part === part) ? {} : { briefLogs: [...s.briefLogs, create<BriefLog>({ day, part })] })),
  }),
});

/** The mode in force today. A mode past its end day falls back to Normal. */
export function useMode(): Mode {
  return useToday((s) => (s.mode !== 'Normal' && s.modeUntil >= todayKey() ? s.mode : 'Normal'));
}

export { MODE_CHIP, MODE_SUB } from './modeText';
