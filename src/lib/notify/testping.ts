import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { ensureChannels } from './channels';
import { readPermission } from './permissions';
import { channelIdOf } from './triggers';

export type TestPing = 'sent' | 'web' | 'permission' | 'failed';
/** Its own id. The engine never cancels it. */
export const TEST_PING_ID = 'lokin:test-ping';
const ID = TEST_PING_ID;

/**
 * Schedule one ping a few seconds out, on the Reminders channel, outside the planner. It proves
 * the whole path on this phone: permission, channel, the OS scheduler and the banner.
 */
export async function sendTestPing(afterSec = 5): Promise<TestPing> {
  if (Platform.OS === 'web') return 'web';
  try {
    if ((await readPermission()) !== 'granted') return 'permission';
    await ensureChannels();
    await Notifications.cancelScheduledNotificationAsync(ID).catch(() => undefined);
    await Notifications.scheduleNotificationAsync({
      identifier: ID,
      content: { title: 'Ping works', body: 'This is what a Betterish reminder looks like.', data: { kind: 'task', key: 'test-ping', to: 'Pings' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: afterSec, channelId: channelIdOf('reminder') },
    });
    return 'sent';
  } catch {
    return 'failed';
  }
}
