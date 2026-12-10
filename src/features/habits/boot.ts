import { AppState } from 'react-native';
import { usePings } from '@/lib/notify';
import { registry } from '@/lib/registry';
import { reconcile } from '@/lib/notify';
import { atMin, addDays, dayKey, now } from '@/lib/time';
import { takeLegacyRecap, takeLegacyWish } from '@/features/alarms/actions';
import { adoptAlarmMinutes } from '@/features/recap/actions';
import { showQueuedCelebration } from './actions';
import { useHabits } from './store';

/** Close finished days, move the old birthday alarm switch to Pings, and show any celebration that was waiting. */
export function settleNow(): void {
  useHabits.getState().settle();
}

let timer: ReturnType<typeof setTimeout> | undefined;
function armMidnight(): void {
  if (timer) clearTimeout(timer);
  const next = atMin(addDays(dayKey(), 1), 0) + 1000;
  timer = setTimeout(() => {
    settleNow();
    void reconcile('midnight');
    armMidnight();
  }, Math.max(1000, next - now()));
}

export async function bootHabits(): Promise<void> {
  await registry.whenHydrated(['habits', 'alarms', 'today'], 2000);
  settleNow();
  const legacy = takeLegacyWish();
  if (legacy !== null) usePings.getState().setRow('wish', legacy);
  await registry.whenHydrated(['recap'], 2000);
  const recapMin = takeLegacyRecap();
  if (recapMin !== null) adoptAlarmMinutes(recapMin, null);
  armMidnight();
  AppState.addEventListener('change', (s) => {
    if (s === 'active') { settleNow(); armMidnight(); }
  });
  showQueuedCelebration();
}

if (typeof jest === 'undefined') void bootHabits();
