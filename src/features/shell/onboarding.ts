import { newAlarm, saveAlarm } from '@/features/alarms/actions';
import { createStarterFasts, type StarterFast } from '@/features/calendar/actions';
import { setWaterGoal } from '@/features/water/actions';
import '@/features/alarms/selectors';
import { readPermission } from '@/lib/notify/permissions';
import { stat } from '@/lib/stats';
import { deviceTz, now, type Min } from '@/lib/time';
import { setSettings, useSettings, type OnboardingState } from '@/lib/settings';
import { createHabits, missingKeys } from './starters';

/** Starter fasts onboarding offers, none picked by default (Q-D4). */
export const FASTS: readonly StarterFast[] = ['Ekadashi', 'Purnima', 'Amavasya'];

export type FinishResult = { habits: string[]; alarms: number };

/** The saved answers, or empty ones. */
export function answersOf(o: OnboardingState | null): OnboardingState['answers'] {
  return o?.answers ?? { wakeMin: null, habitKeys: [], customHabits: [], waterGoalMl: null, wantsLock: null };
}

const hasAlarm = (label: string): boolean => stat('alarms.hasLabel', label) === true;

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
  const fasts = (a.fasts ?? []).filter((f): f is StarterFast => FASTS.includes(f as StarterFast));
  if (fasts.length) createStarterFasts(fasts);
  let alarms = 0;
  const granted = (await readPermission().catch(() => 'denied')) === 'granted';
  // The wake step says "Your alarm and your first habit use this", so a wake time the person kept
  // makes the alarm. A wake-up call rings even inside quiet hours (a 5:30 alarm must not wait for 6).
  if (granted && wake !== null && !hasAlarm('Wake up')) {
    await saveAlarm(newAlarm({ label: 'Wake up', timeMin: wake, ping: 'alarm', quietHours: true, part: 'morning' }));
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
