import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { usePings } from '@/lib/notify';
import { useRecap } from './store';

/**
 * Weekly recap every Sunday at 8 pm and monthly on the 1st at 9 am (docs/SCOPE.md, Weekly report).
 * Tapping either opens Report. Runs once; the ids are kept so it is not scheduled twice.
 */
export async function scheduleRecaps() {
  if (Platform.OS === 'web') return;
  const st = useRecap.getState();
  if (st.scheduled.length || !usePings.getState().on.recap) return;
  const week = await Notifications.scheduleNotificationAsync({
    content: { title: 'Your week just dropped', body: 'See what to fix and what to focus on.', data: { to: 'Report', kind: 'recap' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 1, hour: 20, minute: 0 },
  });
  const month = await Notifications.scheduleNotificationAsync({
    content: { title: 'Your month just dropped', body: 'The monthly wrap is ready.', data: { to: 'Report', kind: 'recap' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.MONTHLY, day: 1, hour: 9, minute: 0 },
  });
  st.setScheduled([week, month]);
}
