import type { BaseRecord } from '@/lib/record';
import type { Day } from '@/lib/time';
import type { Mode } from '@/features/habits/types';
import type { ModeEnd } from './store';

/** The Brief was opened and closed: one per part and day. Night ones count as a reviewed night. */
export type BriefLog = BaseRecord & { day: Day; part: 'morning' | 'night' };

export type TodayData = {
  mode: Mode;
  modeEnd: ModeEnd;
  /** Last day of the current mode, 'YYYY-MM-DD'. Empty until a mode is set. */
  modeUntil: string;
  /** Day -> mode, so streaks know which days were paused. */
  modeDays: Record<string, Mode>;
  briefLogs: BriefLog[];
  /** The last day the flame confetti went off. It goes off once a day. */
  burstDay?: Day;
};
