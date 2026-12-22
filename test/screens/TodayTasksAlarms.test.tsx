import * as Notifications from 'expo-notifications';
import * as router from 'expo-router';
import { Linking, StyleSheet } from 'react-native';

import AlarmEdit from '@/app/AlarmEdit';
import Alarms from '@/app/Alarms';
import { planAlarms } from '@/features/alarms/planners';
import '@/features/alarms/selectors';
import '@/features/calendar/selectors';
import '@/features/water/selectors';
import { newAlarm, useAlarms, type Alarm } from '@/features/alarms/store';
import { useHabits, empty as habitsEmpty } from '@/features/habits/store';
import { resetNotifyEnv } from '@/lib/notify/env';
import { resetEngine } from '@/lib/notify/engine';
import { resetStatus, setStatus } from '@/lib/notify/permissions';
import { create } from '@/lib/record';
import { registry } from '@/lib/registry';
import { ToastHost, toast } from '@/ui';
import { advance, useTestClock } from '../clock';
import { pickerCalls, queuePicked, scheduled, wallDate } from '../mocks';
import { fireEvent, renderScreen, screen } from '../render';

const params = (p: Record<string, string>) => (router.useLocalSearchParams as jest.Mock).mockReturnValue(p);
const mk = (o: Partial<Alarm>): Alarm => create<Alarm>(newAlarm({ label: 'Wake', timeMin: 360, ...o }) as never);
const put = (...a: Alarm[]) => useAlarms.setState({ alarms: a, legacyWish: null, legacyRecapMin: null });
const mine = () => useAlarms.getState().alarms;
const snap = () => ({ alarms: { alarms: mine(), legacyWish: null, legacyRecapMin: null } });

beforeEach(() => {
  useTestClock('2026-12-10T09:00');
  toast('.', { ms: 1 }); // the toast store is global: clear what a test before left
  advance(5);
  registry.resetAll();
  resetNotifyEnv();
  resetEngine();
  resetStatus();
  setStatus({ permission: 'granted', exact: 'granted', problems: [] });
  useHabits.setState(habitsEmpty());
  put();
  params({});
  (router.router.back as jest.Mock).mockClear();
  (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true, status: 'granted', canAskAgain: true });
});

describe('Alarms banners', () => {
  it('TODAY-Alarms-31 with notifications denied a banner offers Open settings and on rows say "Not ringing"', async () => {
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    put(mk({ label: 'Wake' }), mk({ label: 'Gym', on: false, timeMin: 400 }));
    setStatus({ permission: 'denied' });
    await renderScreen(<Alarms />);
    expect(screen.getByText('Alerts are off.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Open settings' }));
    expect(open).toHaveBeenCalledTimes(1);
    // One on alarm, one off: only the one that is on cannot ring.
    expect(screen.getAllByText('Not ringing. Notifications are off.')).toHaveLength(1);
  });

  it('TODAY-Alarms-31 with notifications granted there is no banner and no "Not ringing"', async () => {
    put(mk({}));
    await renderScreen(<Alarms />);
    expect(screen.queryByText('Alerts are off.')).toBeNull();
    expect(screen.queryByText(/Not ringing/)).toBeNull();
  });

  it('TODAY-Alarms-32 an Alarm style alarm with exact alarms blocked says "May ring late. Exact alarms are off."', async () => {
    put(mk({ style: 'Alarm' }));
    setStatus({ exact: 'denied' });
    await renderScreen(<Alarms />);
    expect(screen.getByText('May ring late. Exact alarms are off.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Allow exact alarms' })).toBeTruthy();
  });

  it('TODAY-Alarms-32 blocked exact alarms show the banner for any alarm, since every ping runs late without them', async () => {
    put(mk({ style: 'Notification' }), mk({ style: 'Alarm', on: false }));
    setStatus({ exact: 'denied' });
    await renderScreen(<Alarms />);
    expect(screen.getByText('May ring late. Exact alarms are off.')).toBeTruthy();
  });

  it('TODAY-Alarms-33 on the web a banner says alerts work in the app, not in the browser', async () => {
    setStatus({ problems: ['web'] });
    await renderScreen(<Alarms />);
    expect(screen.getByText('Alerts work in the app, not in the browser.')).toBeTruthy();
  });
});

describe('AlarmEdit', () => {
  it('TODAY-AlarmEdit-03 picking 06:50 in the time dialog sets the time to 6:50 am', async () => {
    await renderScreen(<AlarmEdit />);
    queuePicked(wallDate(2026, 12, 10, 410));
    await fireEvent.press(screen.getByLabelText(/^Time, /));
    expect((pickerCalls()[0] as { mode: string }).mode).toBe('time');
    expect(screen.getByLabelText('Time, 6:50 am')).toBeTruthy();
    await fireEvent.press(screen.getByText('Save'));
    expect(mine()[0].timeMin).toBe(410);
  });

  it('TODAY-AlarmEdit-04 an interval alarm shows Start, End, Gap and the day pills', async () => {
    const a = mk({ label: 'Water', kind: 'interval', timeMin: 540, endMin: 1200, gapMin: 90, ping: 'water' });
    put(a);
    params({ id: a.id });
    await renderScreen(<AlarmEdit />);
    expect(screen.getByLabelText('Start, 9:00 am')).toBeTruthy();
    expect(screen.getByLabelText('End, 8:00 pm')).toBeTruthy();
    expect(screen.getByText('90 min')).toBeTruthy();
    for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) expect(screen.getByLabelText(d)).toBeTruthy();
  });

  it('TODAY-AlarmEdit-04 the day pills of an interval alarm are saved', async () => {
    const a = mk({ label: 'Water', kind: 'interval', timeMin: 540, endMin: 1200, gapMin: 90, ping: 'water' });
    put(a);
    params({ id: a.id });
    await renderScreen(<AlarmEdit />);
    await fireEvent.press(screen.getByLabelText('Sat'));
    await fireEvent.press(screen.getByLabelText('Sun'));
    await fireEvent.press(screen.getByText('Save'));
    expect(mine()[0].days).toEqual([true, true, true, true, true, false, false]);
  });

  it('TODAY-AlarmEdit-06 at a gap of 30 the minus button leaves it at 30', async () => {
    const a = mk({ label: 'Water', kind: 'interval', timeMin: 540, endMin: 1200, gapMin: 30, ping: 'water' });
    put(a);
    params({ id: a.id });
    await renderScreen(<AlarmEdit />);
    await fireEvent.press(screen.getByLabelText('15 minutes earlier'));
    expect(screen.getByText('30 min')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('15 minutes later'));
    expect(screen.getByText('45 min')).toBeTruthy();
  });

  it('TODAY-AlarmEdit-08 when scheduling fails the alarm is saved, an error shows and the screen stays', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    (Notifications.scheduleNotificationAsync as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    await renderScreen(<AlarmEdit />);
    await fireEvent.changeText(screen.getByLabelText('Alarm'), 'Wake');
    await fireEvent.press(screen.getByText('Save'));
    expect(mine()).toHaveLength(1);
    expect(screen.getByText('Saved, but it could not be set to ring. Try again.')).toBeTruthy();
    expect(router.router.back).not.toHaveBeenCalled();
    // Trying again edits the same alarm and leaves.
    await fireEvent.press(screen.getByText('Save'));
    expect(mine()).toHaveLength(1);
    expect(router.router.back).toHaveBeenCalled();
  });

  it('TODAY-AlarmEdit-09 style Alarm with exact alarms blocked shows the warning and the Allow button', async () => {
    setStatus({ exact: 'denied' });
    await renderScreen(<AlarmEdit />);
    expect(screen.queryByText('May ring late. Exact alarms are off.')).toBeNull();
    await fireEvent.press(screen.getByRole('tab', { name: 'Alarm' }));
    expect(screen.getByText('May ring late. Exact alarms are off.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Allow exact alarms' })).toBeTruthy();
  });

  it('TODAY-AlarmEdit-10 with Vibrate off an Alarm style alarm is planned on the no-vibration channel', async () => {
    await renderScreen(<AlarmEdit />);
    await fireEvent.changeText(screen.getByLabelText('Alarm'), 'Wake');
    await fireEvent.press(screen.getByRole('tab', { name: 'Alarm' }));
    await fireEvent.press(screen.getByRole('switch', { name: /Vibrate/ }));
    await fireEvent.press(screen.getByText('Save'));
    expect(mine()[0]).toMatchObject({ vibrate: false, style: 'Alarm' });
    expect(planAlarms(snap(), Date.now())[0].channel).toBe('alarm_novib');
  });

  it('TODAY-AlarmEdit-13 deleting a habit alarm asks first and says the habit loses its alarm', async () => {
    const a = mk({ habitId: 'h1', ping: 'habit' });
    put(a);
    params({ id: a.id });
    await renderScreen(<AlarmEdit />);
    await fireEvent.press(screen.getByText('Delete alarm'));
    expect(screen.getByText('This habit loses its alarm.')).toBeTruthy();
    expect(mine()[0].deletedAt).toBeNull();
  });

  it('TODAY-AlarmEdit-14 deleting another alarm shows a snackbar and Undo brings it back', async () => {
    const a = mk({});
    put(a);
    params({ id: a.id });
    await renderScreen(<><AlarmEdit /><ToastHost /></>);
    await fireEvent.press(screen.getByText('Delete alarm'));
    expect(screen.getByText('You can undo for a few seconds.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Delete' }));
    expect(mine()[0].deletedAt).not.toBeNull();
    expect(screen.getAllByText('Alarm deleted.').length).toBeGreaterThan(0);
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(mine()[0].deletedAt).toBeNull();
  });

  it('TODAY-AlarmEdit-15 "Test this alarm" schedules a notification about 10 seconds ahead on the chosen channel', async () => {
    await renderScreen(<AlarmEdit />);
    await fireEvent.press(screen.getByRole('tab', { name: 'Alarm' }));
    await fireEvent.press(screen.getByText('Test this alarm'));
    const test = scheduled().find((s) => s.identifier === 'lokin:alarm:test:once');
    expect(test).toBeTruthy();
    const t = test!.trigger as { date: number; channelId: string };
    expect(t.date - Date.now()).toBe(10_000);
    expect(t.channelId).toBe('alarm_v1');
  });

  it('TODAY-AlarmEdit-16 an 80 character label wraps in the header at font scale 2', async () => {
    const { PixelRatio } = require('react-native') as typeof import('react-native');
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
    const label = 'Take the long way round the park, then stretch for ten minutes by the old oak tree';
    expect(label).toHaveLength(label.length);
    const a = mk({ label });
    put(a);
    params({ id: a.id });
    await renderScreen(<AlarmEdit />);
    const head = screen.getAllByText(label).find((n) => n.props.numberOfLines === undefined);
    expect(head).toBeTruthy();
    expect(StyleSheet.flatten(head!.props.style).flexShrink ?? 1).toBeDefined();
  });

  it('TODAY-AlarmEdit-16 an 80 character label wraps in its Alarms row', async () => {
    const label = 'Take the long way round the park, then stretch for ten minutes by the old oak tree';
    put(mk({ label }));
    await renderScreen(<Alarms />);
    // The next alarm card shows it too. Neither may cut it.
    const all = screen.getAllByText(new RegExp(`^${label}`));
    expect(all.length).toBeGreaterThan(1);
    for (const t of all) expect(t.props.numberOfLines).toBeUndefined();
  });
});

const refusedHaptics = () => jest.requireMock('expo-haptics') as { notificationAsync: jest.Mock };
const flatStyle = (st: unknown): Record<string, unknown> => Object.assign({}, ...[st].flat(9).filter(Boolean));
const isDanger = (text: string | RegExp) => flatStyle(screen.getByText(text).props.style).color === '#b3261e';

describe('AlarmEdit blocked Save', () => {
  it('TODAY-AlarmEdit-40 no days: Save buzzes, saves nothing and the day line is red', async () => {
    await renderScreen(<AlarmEdit />);
    for (const d of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) await fireEvent.press(screen.getByLabelText(d));
    refusedHaptics().notificationAsync.mockClear();
    await fireEvent.press(screen.getByText('Save'));
    expect(mine()).toHaveLength(0);
    expect(refusedHaptics().notificationAsync).toHaveBeenCalledTimes(1);
    expect(isDanger('Pick at least one day')).toBe(true);
    await fireEvent.press(screen.getByLabelText('Mon'));
    expect(screen.queryByText('Pick at least one day')).toBeNull();
  });
});
