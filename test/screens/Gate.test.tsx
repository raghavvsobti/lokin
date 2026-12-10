import { router } from 'expo-router';
import { act } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { Text } from 'react-native';

import { Gate } from '@/lib/gate';
import { isLocked } from '@/lib/lock';
import { registry } from '@/lib/registry';
import { empty, setSettings, useSettings } from '@/lib/settings';
import { setAuth } from '../mocks';
import { renderScreen, screen, waitFor } from '../render';
import { useTestClock } from '../clock';

const mockSeg: { current: string[] } = { current: ['index'] };
jest.mock('expo-router', () => {
  const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) };
  return { router, useSegments: () => mockSeg.current, useRouter: () => router, useLocalSearchParams: jest.fn(() => ({})) };
});

const auth = jest.requireMock('expo-local-authentication') as { authenticateAsync: jest.Mock };
let change: (s: string) => void = () => undefined;

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true });
  mockSeg.current = ['index'];
  jest.clearAllMocks();
  auth.authenticateAsync.mockImplementation(async () => ({ success: true }));
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => {
    change = fn;
    return { remove: jest.fn() };
  }) as never);
});
afterEach(() => jest.restoreAllMocks());

const app = () => <Gate><Text>Today screen</Text></Gate>;

describe('Gate', () => {
  it('START-Gate-05 sends a signed out user to Login and covers the screen meanwhile', async () => {
    useSettings.setState({ mode: 'none', onboarded: false });
    mockSeg.current = ['Water'];
    await renderScreen(app());
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/Login'));
  });

  it('START-Gate-07 covers the first frame when app lock is on', async () => {
    auth.authenticateAsync.mockImplementation(() => new Promise(() => undefined));
    useSettings.setState({ appLock: true });
    await renderScreen(app());
    expect(await screen.findByText('Unlock')).toBeTruthy();
    expect(isLocked()).toBe(true);
  });

  it('START-Gate-08 says to set up a screen lock when the phone has none, and stays locked', async () => {
    setAuth({ enrolled: false });
    useSettings.setState({ appLock: true });
    await renderScreen(app());
    expect(await screen.findByText('Set up a screen lock in your phone settings to use app lock.')).toBeTruthy();
    expect(isLocked()).toBe(true);
  });

  it('START-Gate-09 unlock removes the cover with one prompt', async () => {
    useSettings.setState({ appLock: true });
    await renderScreen(app());
    await waitFor(() => expect(screen.queryByText('Unlock')).toBeNull());
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);
    expect(isLocked()).toBe(false);
  });

  it('START-Gate-10 turning app lock on later does not prompt from the Gate', async () => {
    await renderScreen(app());
    await act(async () => { setSettings({ appLock: true }); });
    expect(auth.authenticateAsync).not.toHaveBeenCalled();
    expect(screen.queryByText('Unlock')).toBeNull();
  });

  it('START-Gate-11 and 12 lock again only after the grace time', async () => {
    useSettings.setState({ appLock: true, lockAfterSec: 300 });
    useTestClock('2026-12-10T10:00');
    await renderScreen(app());
    await waitFor(() => expect(isLocked()).toBe(false));
    auth.authenticateAsync.mockClear();
    await act(async () => { change('background'); });
    useTestClock('2026-12-10T10:02');
    await act(async () => { change('active'); });
    expect(auth.authenticateAsync).not.toHaveBeenCalled();
    await act(async () => { change('background'); });
    useTestClock('2026-12-10T10:09');
    await act(async () => { change('active'); });
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);
  });

  it('START-Login-06 and 12 an onboarded user on Login is sent to Today', async () => {
    mockSeg.current = ['Login'];
    await renderScreen(app());
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
  });

  it('START-Onb-12 a half finished user is sent back to onboarding', async () => {
    useSettings.setState({ onboarded: false, onboarding: { step: 'habits', answers: { wakeMin: null, habitKeys: [], customHabits: [], waterGoalMl: null, wantsLock: null }, startedAt: 1, finishedAt: null } });
    await renderScreen(app());
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/Onboard'));
  });
});
