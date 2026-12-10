import { useLocalSearchParams } from 'expo-router';
import { AppState } from 'react-native';

import Setup from '@/app/Setup';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { act, renderScreen, screen } from '../render';

jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestForegroundPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
}));

const notif = jest.requireMock('expo-notifications') as { getPermissionsAsync: jest.Mock };

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState(empty());
  (useLocalSearchParams as jest.Mock).mockReturnValue({});
});

describe('Setup coverage', () => {
  it('START-Setup-09 turns Notifications on by itself when the app comes back after the user allowed it in phone settings', async () => {
    notif.getPermissionsAsync.mockImplementation(async () => ({ granted: false, status: 'denied', canAskAgain: false }));
    let onChange: ((s: string) => void) | undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_t: string, fn: (s: string) => void) => {
      onChange = fn;
      return { remove: jest.fn() };
    }) as never);
    await renderScreen(<Setup />);
    expect(await screen.findByRole('switch', { name: 'Notifications, off' })).toBeTruthy();
    notif.getPermissionsAsync.mockImplementation(async () => ({ granted: true, status: 'granted', canAskAgain: true }));
    await act(async () => { onChange?.('active'); });
    expect(await screen.findByRole('switch', { name: 'Notifications, on' })).toBeTruthy();
    expect(screen.queryByText('Notifications are off. Pings cannot reach you.')).toBeNull();
  });
});
