import { router } from 'expo-router';
import { act } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { Text } from 'react-native';

import { authenticate, Gate } from '@/lib/gate';
import { LockEmergency } from '@/features/shell/LockEmergency';
import { fireEvent } from '../render';
import { isLocked } from '@/lib/lock';
import { registry } from '@/lib/registry';
import { empty, setSettings, useSettings } from '@/lib/settings';
import { setAuth } from '../mocks';
import { renderScreen, screen, waitFor } from '../render';
import { useTestClock } from '../clock';
import { asAndroid } from '../mocks';

// These flows are the Android wording (fingerprint, PIN). Jest itself runs as iOS.
beforeEach(asAndroid);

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
    auth.authenticateAsync.mockImplementation(async () => ({ success: false, error: 'user_cancel' }));
    useSettings.setState({ appLock: true });
    await renderScreen(app());
    expect(await screen.findByLabelText('Unlock with fingerprint')).toBeTruthy();
    expect(isLocked()).toBe(true);
  });

  it('START-Gate-08 says to set up a screen lock when the phone has none, and stays locked', async () => {
    setAuth({ enrolled: false });
    useSettings.setState({ appLock: true });
    await renderScreen(app());
    expect(await screen.findByText('Set up a screen lock in your phone settings to use app lock.')).toBeTruthy();
    expect(isLocked()).toBe(true);
  });

  it('START-Gate-10 a prompt opened by Settings that sends the app to background does not re-lock or prompt again', async () => {
    useSettings.setState({ appLock: true });
    await renderScreen(app());
    await waitFor(() => expect(screen.queryByLabelText('Unlock with fingerprint')).toBeNull());
    let finish: (v: { success: boolean }) => void = () => undefined;
    auth.authenticateAsync.mockImplementation(() => new Promise((r) => { finish = r; }));
    const pending = authenticate('Turn off app lock');
    await waitFor(() => expect(auth.authenticateAsync).toHaveBeenCalledTimes(2));
    await act(async () => { change('inactive'); });
    await act(async () => { change('background'); });
    await act(async () => finish({ success: true }));
    await pending;
    await act(async () => { change('active'); });
    expect(screen.queryByLabelText('Unlock with fingerprint')).toBeNull();
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(2);
  });

  it('START-Gate-07 shows the emergency card button under the lock only when the switch is on', async () => {
    auth.authenticateAsync.mockImplementation(async () => ({ success: false, error: 'user_cancel' }));
    useSettings.setState({ appLock: true, emergencyOnLock: false });
    await renderScreen(<Gate lockExtra={<LockEmergency />}><Text>Today screen</Text></Gate>);
    expect(await screen.findByLabelText('Unlock with fingerprint')).toBeTruthy();
    expect(screen.queryByText('Emergency card')).toBeNull();
    await act(async () => { useSettings.setState({ emergencyOnLock: true }); });
    await fireEvent.press(await screen.findByRole('button', { name: 'Emergency card' }));
    expect(await screen.findByText('No emergency card saved yet.')).toBeTruthy();
  });

  it('START-Gate-07 shows the saved emergency card read only under the lock', async () => {
    const SecureStore = jest.requireMock('expo-secure-store') as { setItemAsync(k: string, v: string): Promise<void> };
    await SecureStore.setItemAsync('lokin.emergency.card', JSON.stringify({ blood: 'O+', allergies: ['Peanuts'], conditions: [], otherMeds: '', meds: [], number: '112', contacts: { first: { name: 'Ma', phone: '+91 98200 00000' } } }));
    auth.authenticateAsync.mockImplementation(async () => ({ success: false, error: 'user_cancel' }));
    useSettings.setState({ appLock: true, emergencyOnLock: true });
    await renderScreen(<Gate lockExtra={<LockEmergency />}><Text>Today screen</Text></Gate>);
    await fireEvent.press(await screen.findByRole('button', { name: 'Emergency card' }));
    expect(await screen.findByText('Call 112')).toBeTruthy();
    expect(screen.getByText('Call Ma')).toBeTruthy();
    expect(screen.getByText(/Peanuts/)).toBeTruthy();
  });

  it('START-Gate-09 unlock removes the cover with one prompt', async () => {
    useSettings.setState({ appLock: true });
    await renderScreen(app());
    await waitFor(() => expect(screen.queryByLabelText('Unlock with fingerprint')).toBeNull());
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);
    expect(isLocked()).toBe(false);
  });

  it('START-Gate-10 turning app lock on later does not prompt from the Gate', async () => {
    await renderScreen(app());
    await act(async () => { setSettings({ appLock: true }); });
    expect(auth.authenticateAsync).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Unlock with fingerprint')).toBeNull();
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

describe('Gate, fingerprint first', () => {
  const la = jest.requireMock('expo-local-authentication') as { __set: (p: { level: number | null }) => void };
  afterEach(() => la.__set({ level: null }));
  beforeEach(() => {
    auth.authenticateAsync.mockImplementation(async () => ({ success: false, error: 'user_cancel' }));
    useSettings.setState({ appLock: true, name: 'Raghav Sobti' });
  });

  it('START-Gate-30 with a fingerprint set up, the lock asks for the fingerprint only and shows the big fingerprint button', async () => {
    await renderScreen(app());
    expect(await screen.findByLabelText('Unlock with fingerprint')).toBeTruthy();
    expect(screen.getByTestId('lock-screen')).toBeTruthy();
    expect(auth.authenticateAsync).toHaveBeenCalledWith(expect.objectContaining({ disableDeviceFallback: true }));
    expect(screen.getByText(/, Raghav\.$/)).toBeTruthy();
  });

  it('START-Gate-31 "Use phone PIN instead" asks with the PIN allowed, and success opens the app', async () => {
    await renderScreen(app());
    await screen.findByLabelText('Unlock with fingerprint');
    auth.authenticateAsync.mockImplementation(async () => ({ success: true }));
    await act(async () => { fireEvent.press(screen.getByText('Use phone PIN instead')); });
    expect(auth.authenticateAsync).toHaveBeenLastCalledWith(expect.objectContaining({ disableDeviceFallback: false }));
    await waitFor(() => expect(screen.queryByTestId('lock-screen')).toBeNull());
  });

  it('START-Gate-32 cancelled, left the app and came straight back: the fingerprint prompt opens again', async () => {
    await renderScreen(app());
    await screen.findByLabelText('Unlock with fingerprint');
    const before = auth.authenticateAsync.mock.calls.length;
    await act(async () => { change('active'); });
    await waitFor(() => expect(auth.authenticateAsync.mock.calls.length).toBe(before + 1));
  });

  describe('a fingerprint prompt that never shows', () => {
    const cancel = (auth as unknown as { cancelAuthenticate: jest.Mock }).cancelAuthenticate;
    const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
    const state = (s: string) => { Object.defineProperty(AppState, 'currentState', { value: s, configurable: true, writable: true }); };
    beforeEach(() => { state('active'); cancel.mockClear(); auth.authenticateAsync.mockReset(); auth.authenticateAsync.mockImplementation(async () => ({ success: true })); });
    afterEach(() => state('active'));

    it('START-Gate-34 opened while not in front: nothing is asked until the app comes to the front', async () => {
      state('background');
      useSettings.setState({ appLock: true });
      await renderScreen(app());
      await wait(20);
      expect(auth.authenticateAsync).not.toHaveBeenCalled();
      expect(isLocked()).toBe(true);
      state('active');
      await act(async () => { change('active'); });
      await waitFor(() => expect(isLocked()).toBe(false));
      expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);
    });

    it('START-Gate-35 left while it was asking and no answer came: the return asks afresh', async () => {
      auth.authenticateAsync.mockImplementationOnce(() => new Promise(() => undefined));
      useSettings.setState({ appLock: true });
      await renderScreen(app());
      await waitFor(() => expect(auth.authenticateAsync).toHaveBeenCalledTimes(1));
      await act(async () => { change('background'); change('active'); });
      await wait(1300);
      expect(cancel).toHaveBeenCalled();
      expect(auth.authenticateAsync).toHaveBeenCalledTimes(2);
      await waitFor(() => expect(isLocked()).toBe(false));
    });

    it('START-Gate-36 no sheet and no answer: the button works again after a moment, never needing a restart', async () => {
      auth.authenticateAsync.mockImplementationOnce(() => new Promise(() => undefined));
      useSettings.setState({ appLock: true });
      await renderScreen(app());
      await waitFor(() => expect(auth.authenticateAsync).toHaveBeenCalledTimes(1));
      await wait(3100);
      expect(isLocked()).toBe(true);
      await act(async () => { fireEvent.press(screen.getByLabelText('Unlock with fingerprint')); });
      await wait(400);
      expect(auth.authenticateAsync).toHaveBeenCalledTimes(2);
      await waitFor(() => expect(isLocked()).toBe(false));
    }, 15000);

    it('START-Gate-37 an old prompt blocking new ones is dropped, and the lock asks again by itself', async () => {
      auth.authenticateAsync.mockImplementationOnce(async () => ({ success: false, error: 'app_cancel' }));
      useSettings.setState({ appLock: true });
      await renderScreen(app());
      await wait(500);
      expect(cancel).toHaveBeenCalledTimes(1);
      expect(isLocked()).toBe(false);
    });
  });

  it('START-Gate-33 a phone with only a PIN gets one Unlock with phone PIN button and no fingerprint', async () => {
    la.__set({ level: 1 });
    await renderScreen(app());
    expect(await screen.findByText('Unlock with phone PIN')).toBeTruthy();
    expect(screen.queryByLabelText('Unlock with fingerprint')).toBeNull();
    expect(auth.authenticateAsync).toHaveBeenCalledWith(expect.objectContaining({ disableDeviceFallback: false }));
  });
});
