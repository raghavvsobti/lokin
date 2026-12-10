import { newAlarm, saveAlarm } from '@/features/alarms/actions';
import { setWaterGoal } from '@/features/water/actions';
import { readPermission } from '@/lib/notify/permissions';
import { deviceTz, now, type Min } from '@/lib/time';
import { setSettings, useSettings, type OnboardingState } from '@/lib/settings';
import { createHabits, missingKeys } from './starters';

export type FinishResult = { habits: string[]; alarms: number };

/** The saved answers, or empty ones. */
export function answersOf(o: OnboardingState | null): OnboardingState['answers'] {
  return o?.answers ?? { wakeMin: null, habitKeys: [], customHabits: [], waterGoalMl: null, wantsLock: null };
}

// Contract gap: alarms has no "does one with this label exist" read. Remove the disable when it has.
// eslint-disable-next-line no-restricted-imports
import { useAlarms } from '@/features/alarms/store';

const hasAlarm = (label: string) => useAlarms.getState().alarms.some((a) => a.deletedAt === null && a.label === label);

/**
 * Turn the onboarding answers into a first day: habits (zero streaks), the wake alarm and streak
 * saver when notifications are allowed, the water goal. Safe to run twice: it adds nothing that exists.
 */
export async function finishOnboarding(): Promise<FinishResult> {
  const s = useSettings.getState();
  const a = answersOf(s.onboarding);
  const wake: Min | null = a.wakeMin;
  const ids = createHabits(missingKeys(a.habitKeys, a.customHabits), wake);
  if (a.waterGoalMl !== null) setWaterGoal(a.waterGoalMl);
  let alarms = 0;
  const granted = (await readPermission().catch(() => 'denied')) === 'granted';
  if (granted && wake !== null && a.habitKeys.includes('wake') && !hasAlarm('Wake up')) {
    await saveAlarm(newAlarm({ label: 'Wake up', timeMin: wake, ping: 'habit', part: 'morning' }));
    alarms += 1;
  }
  if (granted && ids.length > 0 && !hasAlarm('Streak saver')) {
    await saveAlarm(newAlarm({ label: 'Streak saver', kind: 'saver', timeMin: 1260, ping: 'habit', part: 'night' }));
    alarms += 1;
  }
  setSettings({
    wakeMin: wake,
    homeTz: s.homeTz ?? deviceTz(),
    appLock: a.wantsLock === true ? true : s.appLock,
    onboarded: true,
    onboarding: s.onboarding ? { ...s.onboarding, step: null, finishedAt: now() } : null,
  });
  return { habits: ids, alarms };
}
