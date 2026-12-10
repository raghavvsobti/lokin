import { applyDemo } from '@/lib/demo';
import { setSettings, useSettings, type OnboardingState } from '@/lib/settings';
import { now } from '@/lib/time';
import { cleanName, nameError } from './name';

let starting = false;

/** What a person has said so far, before they say anything. */
export const freshOnboarding = (at = now()): OnboardingState => ({
  step: 'wake',
  answers: { wakeMin: null, habitKeys: [], customHabits: [], waterGoalMl: null, wantsLock: null },
  startedAt: at,
  finishedAt: null,
});

/**
 * "Start on this phone": make the local account and begin onboarding. Runs once however many times
 * it is called. Returns the error to show, or null when the account was made.
 */
export function startOnThisPhone(text: string): string | null {
  const err = nameError(text);
  if (err) return err;
  if (starting || useSettings.getState().mode !== 'none') return null;
  starting = true;
  try {
    const at = now();
    setSettings({ name: cleanName(text), mode: 'local', createdAt: at, onboarded: false, onboarding: freshOnboarding(at) });
  } finally {
    starting = false;
  }
  return null;
}

/** "Try with sample data". Returns an error line when the phone already holds data. */
export function startWithSample(): string | null {
  const r = applyDemo(true);
  if (!r.ok) return 'Clear your data first.';
  setSettings({ name: 'Sample', onboarded: true, onboarding: null });
  return null;
}
