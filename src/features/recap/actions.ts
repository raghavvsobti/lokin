import type { Min } from '@/lib/time';
import { useRecap } from './store';

/** Cross-feature: the Alarms migration copies the old recap alarm time here. */
export const setWeeklyMin = (m: Min): void => useRecap.getState().setWeeklyMin(m);
export const adoptAlarmMinutes = (weekly: Min | null, monthly: Min | null): void => {
  if (weekly !== null) useRecap.getState().setWeeklyMin(weekly);
  if (monthly !== null) useRecap.getState().setMonthlyMin(monthly);
};
