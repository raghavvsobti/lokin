import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));
import { router } from 'expo-router';

import SignIn from '@/app/SignIn';
import { __resetCloudForTests } from '@/lib/cloud/state';
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';
import { useTestClock } from '../clock';
import { fireEvent, renderScreen, screen, waitFor } from '../render';
import { fakeServer } from './fakeServer';

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://api.test';
  useTestClock('2026-12-13T10:00:00', 'Asia/Dubai');
  global.fetch = fakeServer().fetchFn as never;
  registry.resetAll();
  __resetCloudForTests();
});
afterEach(() => { delete process.env.EXPO_PUBLIC_API_URL; });

describe('Sign in screen', () => {
  it('SYNC-SignIn-01 Create account with email and password opens the account and goes on', async () => {
    await renderScreen(<SignIn />);
    await fireEvent.press(screen.getAllByText('Create account')[0]!);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Raghav');
    await fireEvent.changeText(screen.getByLabelText('Email'), ' Me@X.com ');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'password1');
    await fireEvent.press(screen.getAllByText('Create account').at(-1)!);
    await waitFor(() => expect(useSettings.getState().mode).toBe('cloud'));
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  it('SYNC-SignIn-02 a short password and a bad email are refused before any call', async () => {
    await renderScreen(<SignIn />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'nope');
    await fireEvent.press(screen.getAllByText('Sign in').at(-1)!);
    expect(screen.getByText('Type your email.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Email'), 'me@x.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'short');
    await fireEvent.press(screen.getAllByText('Sign in').at(-1)!);
    expect(screen.getByText('Use at least 8 characters for the password.')).toBeTruthy();
    // Opening the screen wakes the server. Nothing else may go out.
    expect((global.fetch as jest.Mock).mock.calls.filter(([u]) => !String(u).endsWith('/health'))).toEqual([]);
  });

  it('SYNC-SignIn-03 a wrong password reads in plain words', async () => {
    await renderScreen(<SignIn />);
    await fireEvent.changeText(screen.getByLabelText('Email'), 'me@x.com');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'password1');
    await fireEvent.press(screen.getAllByText('Sign in').at(-1)!);
    expect(await screen.findByText('That email and password do not match.')).toBeTruthy();
  });

  it('SYNC-SignIn-04 a build with no server says so', async () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    await renderScreen(<SignIn />);
    expect(screen.getByText('Sync is not set up in this build.')).toBeTruthy();
  });
});
