import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { go } from '@/lib/routes';
import { today as todayKey } from '@/features/today/dates';
import { useToday } from '@/features/today/store';
import { useHabits } from './store';
import { mainStreak, MILESTONES } from './streak';

export function tap() {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/**
 * Tick or untick a habit for a day (today by default). When the tick lands on a
 * milestone (7, 14, 30, 50, 100, 365) the full-screen flame opens.
 */
export function tickHabit(id: string, k = todayKey(), celebrate = true) {
  const modeDays = useToday.getState().modeDays;
  const before = mainStreak(useHabits.getState(), modeDays).n;
  const n = useHabits.getState().toggle(id, k, modeDays);
  tap();
  if (n == null || !celebrate || k !== todayKey()) return;
  const after = mainStreak(useHabits.getState(), modeDays).n;
  if ((MILESTONES as readonly number[]).includes(n)) {
    if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    go('Celebrate', { id, n: String(n) });
  } else if (after > before && (MILESTONES as readonly number[]).includes(after)) {
    go('Celebrate', { n: String(after) });
  }
}
