import { dropSeedStep, persisted } from '@/lib/store';
import type { Mode } from '@/features/habits/types';
import { addDays, today as todayKey } from './dates';

export const MODE_ENDS = ['Tonight', 'Tomorrow night', 'In 3 days', 'In a week'] as const;
export type ModeEnd = (typeof MODE_ENDS)[number];
const END_DAYS: Record<ModeEnd, number> = { Tonight: 0, 'Tomorrow night': 1, 'In 3 days': 2, 'In a week': 6 };

type TodayData = {
  mode: Mode;
  modeEnd: ModeEnd;
  /** Last day of the current mode, 'YYYY-MM-DD'. Empty until a mode is set. */
  modeUntil: string;
  /** Day -> mode, so streaks know which days were paused. */
  modeDays: Record<string, Mode>;
};
type TodayActions = {
  setMode: (m: Mode) => void;
  setModeEnd: (e: ModeEnd) => void;
};

declare module '@/lib/store' {
  interface StoreDataMap {
    today: TodayData;
  }
}

function spread(mode: Mode, end: ModeEnd, prev: Record<string, Mode>) {
  const now = todayKey();
  const days = { ...prev };
  for (const k of Object.keys(days)) if (k >= now) delete days[k];
  if (mode !== 'Normal') for (let i = 0; i <= END_DAYS[end]; i++) days[addDays(now, i)] = mode;
  return { modeDays: days, modeUntil: addDays(now, END_DAYS[end]) };
}

/** A fresh install: a normal day, no mode set. */
export const empty = (): TodayData => ({ mode: 'Normal', modeEnd: 'Tonight', modeUntil: '', modeDays: {} });

/** The Main artboard: a normal day that ends tonight. */
export const seed = (): TodayData => ({ mode: 'Normal', modeEnd: 'Tonight', modeUntil: todayKey(), modeDays: {} });

export const useToday = persisted('today', {
  version: 2,
  empty,
  seed,
  migrations: { 2: dropSeedStep(seed, empty) },
  actions: (set): TodayActions => ({
    setMode: (mode) => set((s) => ({ mode, ...spread(mode, s.modeEnd, s.modeDays) })),
    setModeEnd: (modeEnd) => set((s) => ({ modeEnd, ...spread(s.mode, modeEnd, s.modeDays) })),
  }),
});

/** The mode in force today. A mode past its end day falls back to Normal. */
export function useMode(): Mode {
  return useToday((s) => (s.mode !== 'Normal' && s.modeUntil >= todayKey() ? s.mode : 'Normal'));
}

export const MODE_CHIP: Record<Mode, string> = { Normal: 'Normal day', Travel: 'Travel day', Sick: 'Sick day', Fasting: 'Fasting day', Holiday: 'Holiday' };
