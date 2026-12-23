import type { NotifyStatus, TestPing } from '@/lib/notify';

export type CheckRow = { id: 'permission' | 'exact' | 'battery' | 'next'; title: string; sub: string; ok: boolean; fix?: 'settings' | 'exact' | 'battery' };

/** Why pings do or do not reach this phone, one row per cause. `show` formats a time. */
export function pingCheck(s: NotifyStatus, show: (at: number) => string, battery: 'granted' | 'denied' | 'unknown' = 'unknown'): CheckRow[] {
  const rows: CheckRow[] = [];
  rows.push(s.permission === 'granted' ? { id: 'permission', title: 'Notifications', sub: 'Allowed', ok: true }
    : s.permission === 'undetermined' ? { id: 'permission', title: 'Notifications', sub: 'Not asked yet. Turn on any reminder.', ok: false }
      : { id: 'permission', title: 'Notifications', sub: 'Off. Nothing can reach you.', ok: false, fix: 'settings' });
  if (s.exact !== 'n/a') {
    rows.push(s.exact === 'granted' ? { id: 'exact', title: 'On the minute', sub: 'Allowed. Pings ring on time.', ok: true }
      : { id: 'exact', title: 'On the minute', sub: 'Off. Pings can run a few minutes late.', ok: false, fix: 'exact' });
  }
  // Battery saver holds pings back for hours on many phones. Only shown when the phone can tell.
  if (battery !== 'unknown') {
    rows.push(battery === 'granted' ? { id: 'battery', title: 'Battery saver', sub: 'Leaves Betterish alone.', ok: true }
      : { id: 'battery', title: 'Battery saver', sub: 'Holds pings back. Let Betterish run in the background.', ok: false, fix: 'battery' });
  }
  rows.push(s.nextFire ? { id: 'next', title: 'Next ping', sub: show(s.nextFire.at), ok: true }
    : { id: 'next', title: 'Next ping', sub: s.problems.includes('demo') ? 'Sample data is on, so pings are paused.' : 'Nothing planned. Turn on a reminder.', ok: false });
  return rows;
}

const LINES: Record<TestPing, string> = {
  sent: 'Sent. It lands in 5 seconds.',
  permission: 'Allow notifications first.',
  web: 'Pings only work on the phone.',
  failed: 'The phone refused the ping. Try again.',
};
export const testPingLine = (r: TestPing): string => LINES[r];
