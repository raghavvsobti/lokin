/* Quiet hours and the notification tap, as Today's alarms meet them (spec: scheduling contract C6, C10). */
import * as router from 'expo-router';

import { newAlarm, type Alarm, type AlarmsData } from '@/features/alarms/store';
import { planAlarms } from '@/features/alarms/planners';
import { startNotify, toTriggers } from '@/lib/notify';
import { configureNotify, resetNotifyEnv } from '@/lib/notify/env';
import { resetEngine } from '@/lib/notify/engine';
import { create } from '@/lib/record';
import { atMin } from '@/lib/time';
import { useTestClock } from '../../../../test/clock';

const NOW = atMin('2026-12-10', 8 * 60, 'UTC');
const mk = (o: Partial<Alarm>): Alarm => create<Alarm>(newAlarm({ label: 'A', ...o }) as never);
const trig = (alarms: Alarm[], quiet: { on: boolean; from: number; to: number }) =>
  toTriggers(planAlarms({ alarms: { alarms, legacyWish: null, legacyRecapMin: null } as AlarmsData }, NOW), { at: NOW, tz: 'UTC', deviceTz: 'UTC', quiet, briefOn: false, exact: true });
const hm = (min: number) => ({ hour: Math.floor(min / 60), minute: min % 60 });
const quiet = { on: true, from: 22 * 60, to: 6 * 60 };

beforeEach(() => useTestClock('2026-12-10T08:00', 'UTC'));

describe('alarms and quiet hours', () => {
  it('TODAY-Alarms-12 an alarm with "Ring in quiet hours" on rings at 22:30 itself', () => {
    const out = trig([mk({ timeMin: 22 * 60 + 30, quietHours: true })], quiet);
    expect(out).toHaveLength(1);
    expect(out[0].trigger).toMatchObject(hm(22 * 60 + 30));
    expect(out.some((t) => t.key.startsWith('digest:'))).toBe(false);
  });

  it('TODAY-Alarms-13 a medicine alarm at 23:00 rings through quiet hours', () => {
    const out = trig([mk({ label: 'Vitamin D', timeMin: 23 * 60, ping: 'medicine' })], quiet);
    expect(out).toHaveLength(1);
    expect(out[0].kind).toBe('medicine');
    expect(out[0].trigger).toMatchObject(hm(23 * 60));
  });

  it('TODAY-Alarms-14 quiet hours end at 06:00 and an alarm at 06:00 rings (the window is half open)', () => {
    const out = trig([mk({ timeMin: 6 * 60 })], quiet);
    expect(out).toHaveLength(1);
    expect(out[0].trigger).toMatchObject(hm(6 * 60));
    expect(out.some((t) => t.key.startsWith('digest:'))).toBe(false);
  });

  it('TODAY-Alarms-15 with quiet hours 08:00 to 17:00 an alarm at 12:00 is held back and a summary comes at 17:00', () => {
    const out = trig([mk({ label: 'Lunch', timeMin: 12 * 60 })], { on: true, from: 8 * 60, to: 17 * 60 });
    expect(out.filter((t) => t.key === 'alarm:' + out[0].key.split(':')[1] + ':ring' && t.kind === 'alarm')).toHaveLength(0);
    const digest = out.find((t) => t.key.startsWith('digest:quiet:'));
    expect(digest).toBeTruthy();
    expect(digest!.at).toBe(atMin('2026-12-10', 17 * 60, 'UTC'));
    expect(digest!.body).toContain('Lunch');
    expect(out.every((t) => t.key.startsWith('digest:'))).toBe(true);
  });
});

describe('notification taps', () => {
  it('TODAY-Alarms-34 a cold start with a Habit response opens Habit with the habit id', async () => {
    resetNotifyEnv();
    resetEngine();
    configureNotify({ isSignedIn: () => true, isLocked: () => false, isRoute: () => true });
    const n = jest.requireMock('expo-notifications') as { __setLastResponse(r: unknown): void };
    n.__setLastResponse({
      actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
      notification: { date: 1, request: { identifier: 'lokin:alarm:a1:ring', content: { data: { key: 'alarm:a1:ring', kind: 'habit', to: 'Habit', params: { id: 'h1' }, fireAt: 1 } } } },
    });
    jest.useRealTimers();
    const stop = startNotify();
    for (let i = 0; i < 100 && !(router.router.push as jest.Mock).mock.calls.length; i++) await new Promise((r) => setTimeout(r, 20));
    stop();
    expect(router.router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Habit', params: { id: 'h1' } }));
  });
});
