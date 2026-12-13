import { router } from 'expo-router';
import { Component, type ReactNode } from 'react';
import { AppState, Text } from 'react-native';

import { ErrorBoundary } from '@/app/_layout';
import { Gate } from '@/lib/gate';
import { isLocked } from '@/lib/lock';
import { openFromNotification, resetOpenState } from '@/lib/notify';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { useDayKey } from '@/lib/time';
import { advance, useTestClock } from '../clock';
import { act, fireEvent, renderHook, renderScreen, screen, waitFor } from '../render';
import { asAndroid } from '../mocks';

// These flows are the Android wording (fingerprint, PIN). Jest itself runs as iOS.
beforeEach(asAndroid);

jest.mock('expo-router', () => {
  const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) };
  return { router, useSegments: () => ['index'], useRouter: () => router, useLocalSearchParams: jest.fn(() => ({})) };
});
jest.mock('@expo-google-fonts/inter', () => ({ useFonts: () => [true], Inter_400Regular: 1, Inter_500Medium: 1, Inter_600SemiBold: 1, Inter_700Bold: 1 }));
jest.mock('@expo-google-fonts/gabarito', () => ({ Gabarito_600SemiBold: 1, Gabarito_700Bold: 1, Gabarito_800ExtraBold: 1 }));

const auth = jest.requireMock('expo-local-authentication') as { authenticateAsync: jest.Mock };
let change: (s: string) => void = () => undefined;

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true });
  resetOpenState();
  jest.clearAllMocks();
  auth.authenticateAsync.mockImplementation(async () => ({ success: true }));
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => {
    change = fn;
    return { remove: jest.fn() };
  }) as never);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const app = () => <Gate><Text>Today screen</Text></Gate>;

describe('Gate coverage', () => {
  it('START-Gate-06 renders no children until the saved settings have loaded', async () => {
    let release: (v: 'ok') => void = () => undefined;
    jest.spyOn(registry, 'whenHydrated').mockImplementation(() => new Promise((r) => { release = r; }));
    await renderScreen(app());
    expect(screen.queryByText('Today screen')).toBeNull();
    await act(async () => release('ok'));
    expect(await screen.findByText('Today screen')).toBeTruthy();
  });

  it('START-Gate-21 renders at the 2 second cap when a store loads after 3 seconds', async () => {
    jest.useFakeTimers();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(registry.get('settings')!, 'whenHydrated').mockImplementation(() => new Promise<void>((r) => setTimeout(r, 3000)));
    await renderScreen(app());
    await act(async () => { jest.advanceTimersByTime(1900); });
    expect(screen.queryByText('Today screen')).toBeNull();
    await act(async () => { jest.advanceTimersByTime(200); });
    expect(screen.getByText('Today screen')).toBeTruthy();
    expect(console.warn).toHaveBeenCalledWith('GATE_HYDRATE_TIMEOUT');
  });

  it('START-Gate-12 locks again when the app was in the background longer than the grace time', async () => {
    useSettings.setState({ appLock: true, lockAfterSec: 300 });
    useTestClock('2026-12-10T10:00');
    await renderScreen(app());
    await waitFor(() => expect(isLocked()).toBe(false));
    auth.authenticateAsync.mockClear();
    auth.authenticateAsync.mockImplementation(async () => ({ success: false, error: 'user_cancel' }));
    await act(async () => { change('background'); });
    useTestClock('2026-12-10T10:06');
    await act(async () => { change('active'); });
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);
    expect(await screen.findByLabelText('Unlock with fingerprint')).toBeTruthy();
    expect(isLocked()).toBe(true);
  });

  it('START-Gate-16 a notification tapped while locked opens its screen only after unlock', async () => {
    useSettings.setState({ appLock: true });
    auth.authenticateAsync.mockImplementation(async () => ({ success: false, error: 'user_cancel' }));
    await renderScreen(app());
    expect(await screen.findByLabelText('Unlock with fingerprint')).toBeTruthy();
    openFromNotification({ to: 'Water', key: 'water:1' });
    expect(router.push).not.toHaveBeenCalled();
    auth.authenticateAsync.mockImplementation(async () => ({ success: true }));
    await fireEvent.press(screen.getByLabelText('Unlock with fingerprint'));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Water' })));
    expect(screen.queryByLabelText('Unlock with fingerprint')).toBeNull();
  });

  it('START-Gate-19 a screen that throws shows the broken message and Retry brings the screen back', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let broken = true;
    const Bomb = () => {
      if (broken) throw new Error('boom');
      return <Text>Screen is back</Text>;
    };
    // Expo Router wraps each route this way and passes `error` and `retry` to the exported ErrorBoundary.
    class Router extends Component<{ children: ReactNode }, { error: Error | null }> {
      state = { error: null as Error | null };
      static getDerivedStateFromError(error: Error) { return { error }; }
      render() {
        return this.state.error ? <ErrorBoundary error={this.state.error} retry={() => this.setState({ error: null })} /> : this.props.children;
      }
    }
    await renderScreen(<Router><Bomb /></Router>);
    expect(screen.getByText('Something broke. Your data is safe.')).toBeTruthy();
    expect(screen.getByText('Copy details')).toBeTruthy();
    broken = false;
    await fireEvent.press(screen.getByText('Retry'));
    expect(await screen.findByText('Screen is back')).toBeTruthy();
  });

  it('START-Gate-23 useDayKey changes at midnight without a restart', async () => {
    useTestClock('2026-12-10T23:59:30');
    const { result } = await renderHook(() => useDayKey());
    expect(result.current).toBe('2026-12-10');
    await act(async () => { advance(29_000); });
    expect(result.current).toBe('2026-12-10');
    await act(async () => { advance(3_000); });
    expect(result.current).toBe('2026-12-11');
  });
});
