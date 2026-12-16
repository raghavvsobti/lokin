import { AppState } from 'react-native';

import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { dayKey } from '@/lib/time';

import { useUsage } from './store';

/** Mark today as opened: at launch and each time the app comes back to the front. */
export async function markOpened(): Promise<void> {
  if ((await registry.whenHydrated(['usage', 'settings'] as never, 2000)) !== 'ok') return;
  // Before onboarding nothing is written, so a fresh phone still reads as empty. Sample data keeps its own days.
  const s = useSettings.getState();
  if (!s.onboarded || s.demo) return;
  useUsage.getState().mark(dayKey());
}

if (typeof jest === 'undefined') {
  void markOpened();
  AppState.addEventListener('change', (st) => { if (st === 'active') void markOpened(); });
}
