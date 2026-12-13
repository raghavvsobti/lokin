import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Platform } from 'react-native';

import Setup from '@/app/Setup';
import { readPerms } from '@/features/auth/perms';
import { registry } from '@/lib/registry';
import { empty, setSettings, useSettings } from '@/lib/settings';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
}));

const notif = jest.requireMock('expo-notifications') as { getPermissionsAsync: jest.Mock; requestPermissionsAsync: jest.Mock };
const GRANTED = { granted: true, status: 'granted', canAskAgain: true };
const OFF = { granted: false, status: 'undetermined', canAskAgain: true };

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState(empty());
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
  notif.getPermissionsAsync.mockImplementation(async () => GRANTED);
  notif.requestPermissionsAsync.mockImplementation(async () => GRANTED);
  jest.clearAllMocks();
});

describe('Setup', () => {
  it('START-Setup-01 reads notifications from the phone, not from a saved store', async () => {
    notif.getPermissionsAsync.mockResolvedValueOnce({ granted: true, status: 'granted', canAskAgain: true });
    const perms = await readPerms(5);
    expect(perms.notifications).toEqual({ key: 'notifications', status: 'granted', checkedAt: 5 });
  });

  it('START-Setup-02 puts the switch back and says it is blocked when the phone says no', async () => {
    notif.getPermissionsAsync.mockImplementation(async () => OFF);
    notif.requestPermissionsAsync.mockImplementation(async () => ({ granted: false, status: 'denied', canAskAgain: true }));
    await renderScreen(<Setup />);
    const row = await screen.findByRole('switch', { name: 'Notifications, off' });
    await fireEvent.press(row);
    expect(await screen.findByText('Blocked. Open phone settings to allow it.')).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'Notifications, off' })).toBeTruthy();
  });

  it('START-Setup-03 opens the phone settings when asking again is not allowed', async () => {
    const open = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    notif.getPermissionsAsync.mockImplementation(async () => ({ granted: false, status: 'denied', canAskAgain: false }));
    notif.requestPermissionsAsync.mockImplementation(async () => ({ granted: false, status: 'denied', canAskAgain: false }));
    await renderScreen(<Setup />);
    await fireEvent.press(await screen.findByRole('switch', { name: 'Notifications, off' }));
    const links = await screen.findAllByText('Open settings');
    await fireEvent.press(links[links.length - 1]);
    expect(open).toHaveBeenCalled();
  });

  it('START-Setup-04 says Done and Settings when opened from Settings', async () => {
    (useLocalSearchParams as jest.Mock).mockReturnValue({ from: 'Settings' });
    await renderScreen(<Setup />);
    expect(screen.getByText('Done')).toBeTruthy();
    expect(screen.getByLabelText('Back to Settings')).toBeTruthy();
  });

  it('START-Setup-05 from onboarding, Continue finishes onboarding and opens Today, not a phrase', async () => {
    setSettings({ mode: 'local' });
    await renderScreen(<Setup />);
    await fireEvent.press(screen.getByText('Continue'));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(useSettings.getState().onboarded).toBe(true);
  });

  it('START-Setup-06 has no contacts row yet', async () => {
    await renderScreen(<Setup />);
    expect(screen.queryByText('Contacts')).toBeNull();
  });

  it('START-Setup-07 warns when notifications are off', async () => {
    notif.getPermissionsAsync.mockImplementation(async () => ({ granted: false, status: 'denied', canAskAgain: false }));
    await renderScreen(<Setup />);
    expect(await screen.findByText('Notifications are off. Pings cannot reach you.')).toBeTruthy();
  });

  it('START-Setup-08 says so when the request throws', async () => {
    notif.getPermissionsAsync.mockImplementation(async () => OFF);
    notif.requestPermissionsAsync.mockImplementation(async () => { throw new Error('boom'); });
    await renderScreen(<Setup />);
    await fireEvent.press(await screen.findByRole('switch', { name: 'Notifications, off' }));
    expect(await screen.findByText('That did not work. Try again.')).toBeTruthy();
  });

  it('START-Setup-10 rows are switches with their state in the label', async () => {
    await renderScreen(<Setup />);
    expect(await screen.findByRole('switch', { name: 'Notifications, on' })).toBeTruthy();
  });

  it('PLATFORM-Setup-01 on iPhone the list has no exact alarms, battery saver or app usage rows', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderScreen(<Setup />);
    expect(await screen.findByRole('switch', { name: 'Notifications, on' })).toBeTruthy();
    expect(screen.getByRole('switch', { name: /^Location/ })).toBeTruthy();
    for (const name of [/^Exact alarms/, /^Ignore battery saver/, /^App usage/]) expect(screen.queryByRole('switch', { name })).toBeNull();
    jest.restoreAllMocks();
  });

  it('PLATFORM-Setup-02 on Android all five rows show', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    await renderScreen(<Setup />);
    expect(await screen.findByRole('switch', { name: 'Notifications, on' })).toBeTruthy();
    for (const name of [/^Exact alarms/, /^Ignore battery saver/, /^App usage/, /^Location/]) expect(screen.getByRole('switch', { name })).toBeTruthy();
    jest.restoreAllMocks();
  });
});
