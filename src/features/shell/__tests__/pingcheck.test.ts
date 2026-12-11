import type { NotifyStatus } from '@/lib/notify';

import { pingCheck, testPingLine } from '../pingcheck';

const base: NotifyStatus = { permission: 'granted', exact: 'granted', lastReconcileAt: 1, problems: [], nextFire: { key: 'water:x', at: 1000 } };
const show = (ms: number) => `T${ms}`;

describe('ping check', () => {
  it('START-Pings-30 all good: allowed, on the minute, and the next ping time', () => {
    expect(pingCheck(base, show)).toEqual([
      { id: 'permission', title: 'Notifications', sub: 'Allowed', ok: true },
      { id: 'exact', title: 'On the minute', sub: 'Allowed. Pings ring on time.', ok: true },
      { id: 'next', title: 'Next ping', sub: 'T1000', ok: true },
    ]);
  });
  it('START-Pings-31 blocked notifications offer the phone settings', () => {
    expect(pingCheck({ ...base, permission: 'blocked' }, show)[0]).toEqual({ id: 'permission', title: 'Notifications', sub: 'Off. Nothing can reach you.', ok: false, fix: 'settings' });
    expect(pingCheck({ ...base, permission: 'undetermined' }, show)[0]).toMatchObject({ sub: 'Not asked yet. Turn on any reminder.', ok: false });
  });
  it('START-Pings-32 exact alarms off says pings can run late and offers the fix; other phones skip the row', () => {
    expect(pingCheck({ ...base, exact: 'denied' }, show)[1]).toEqual({ id: 'exact', title: 'On the minute', sub: 'Off. Pings can run a few minutes late.', ok: false, fix: 'exact' });
    expect(pingCheck({ ...base, exact: 'n/a' }, show).map((r) => r.id)).toEqual(['permission', 'next']);
  });
  it('START-Pings-33 nothing planned and sample data each say why no ping is coming', () => {
    expect(pingCheck({ ...base, nextFire: null }, show)[2]).toMatchObject({ sub: 'Nothing planned. Turn on a reminder.', ok: false });
    expect(pingCheck({ ...base, nextFire: null, problems: ['demo'] }, show)[2]).toMatchObject({ sub: 'Sample data is on, so pings are paused.', ok: false });
  });
  it('START-Pings-34 the test ping line matches the result', () => {
    expect(testPingLine('sent')).toBe('Sent. It lands in 5 seconds.');
    expect(testPingLine('permission')).toBe('Allow notifications first.');
    expect(testPingLine('web')).toBe('Pings only work on the phone.');
    expect(testPingLine('failed')).toBe('The phone refused the ping. Try again.');
  });
});
