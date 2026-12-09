import { persisted } from '@/lib/store';

/**
 * Screen time per app group. Reading real usage needs Android's UsageStatsManager,
 * which needs a native module this build does not include. Until then the numbers
 * are the artboard's sample day; limits are real and persist.
 */
export type AppUse = { name: string; today: number; yesterday: number };

type ScreenTime = {
  apps: AppUse[];
  /** Minutes a day, by app name. */
  limits: Record<string, number>;
  cycleLimit: (name: string) => void;
};

export const LIMIT_STEPS = [15, 30, 60, 90, 120] as const;

export const useScreenTime = persisted<ScreenTime>('screentime', (set) => ({
  apps: [
    { name: 'Video', today: 62, yesterday: 80 },
    { name: 'Chat', today: 41, yesterday: 47 },
    { name: 'Photos', today: 28, yesterday: 26 },
    { name: 'Games', today: 17, yesterday: 20 },
    { name: 'lokin', today: 12, yesterday: 12 },
  ],
  limits: { Video: 60, Games: 30 },
  /** No limit -> 15m -> 30m -> 1h -> 1h 30m -> 2h -> no limit. */
  cycleLimit: (name) =>
    set((s) => {
      const cur = s.limits[name];
      const i = cur == null ? -1 : LIMIT_STEPS.indexOf(cur as (typeof LIMIT_STEPS)[number]);
      const limits = { ...s.limits };
      if (i + 1 >= LIMIT_STEPS.length) delete limits[name];
      else limits[name] = LIMIT_STEPS[i + 1];
      return { limits };
    }),
}));

/** 160 -> "2h 40m", 41 -> "41m". */
export function hm(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

/** 60 -> "1 hour a day", 30 -> "30 minutes a day", 90 -> "1h 30m a day". */
export function limitLabel(min: number) {
  if (min === 60) return '1 hour a day';
  if (min % 60 === 0) return `${min / 60} hours a day`;
  if (min < 60) return `${min} minutes a day`;
  return `${hm(min)} a day`;
}
