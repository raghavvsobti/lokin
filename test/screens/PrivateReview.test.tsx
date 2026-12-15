import { act } from '@testing-library/react-native';

import '@/features';
import PrivateAdd from '@/app/PrivateAdd';
import PrivateLog from '@/app/PrivateLog';
import PrivateTracker from '@/app/PrivateTracker';
import { HANDOVER_MS, resetPrivateLock, unlockPrivate, usePrivateLock, lockPrivate } from '@/features/private/lock';
import { usePrivate } from '@/features/private/store';
import { resetLogTap } from '@/features/private/ui';
import { registry } from '@/lib/registry';
import { empty as settingsEmpty, useSettings } from '@/lib/settings';
import { dark } from '@/theme';
import { ToastHost } from '@/ui';
import { fireEvent, renderScreen, screen, waitFor } from '../render';
import { useTestClock } from '../clock';
import { setAuth } from '../mocks';

/** The screenshot block as the phone keeps it: on while any key holds it. */
const mockHeld = new Set<string>();
jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: async (k: string) => { mockHeld.add(k); },
  allowScreenCaptureAsync: async (k: string) => { mockHeld.delete(k); },
  addScreenshotListener: () => ({ remove: () => undefined }),
}));

/** A navigator that can cover a screen and uncover it again. */
let mockFocused = true;
const mockWatchers = new Set<() => void>();
const setFocused = (v: boolean) => { mockFocused = v; mockWatchers.forEach((w) => w()); };
jest.mock('expo-router', () => {
  const React = require('react') as typeof import('react');
  const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), dismissTo: jest.fn(), canGoBack: jest.fn(() => true) };
  return {
    router, useRouter: () => router, useLocalSearchParams: jest.fn(() => ({})), Link: ({ children }: { children: unknown }) => children, Redirect: () => null, Stack: { Screen: () => null },
    useFocusEffect: (cb: () => void | (() => void)) => {
      const [, bump] = React.useReducer((n: number) => n + 1, 0);
      React.useEffect(() => { mockWatchers.add(bump); return () => { mockWatchers.delete(bump); }; }, []);
      React.useEffect(() => (mockFocused ? cb() : undefined), [cb, mockFocused]);
    },
  };
});

const mocked = jest.requireMock('expo-router') as { router: Record<'push' | 'replace' | 'back' | 'navigate' | 'canGoBack', jest.Mock>; useLocalSearchParams: jest.Mock };

beforeEach(() => {
  mockHeld.clear();
  mockFocused = true;
  registry.resetAll();
  resetPrivateLock();
  resetLogTap();
  Object.values(mocked.router).forEach((m) => m.mockClear());
  mocked.router.canGoBack.mockReturnValue(true);
  mocked.useLocalSearchParams.mockReturnValue({});
  setAuth({ result: { success: true }, enrolled: true });
  useSettings.setState({ ...settingsEmpty(), mode: 'local', onboarded: true });
  useTestClock('2026-12-10T10:00:00', 'UTC');
});
afterEach(() => resetPrivateLock());

const seeded = () => registry.get('private')!.applySeed(Date.now());

describe('the screenshot block of a Private log screen', () => {
  it('PRIV-30 each screen holds the block under its own key, so closing one does not let go of the other', async () => {
    seeded();
    const a = await renderScreen(<PrivateLog />);
    const keysA = [...mockHeld];
    expect(keysA).toHaveLength(1);
    mocked.useLocalSearchParams.mockReturnValue({ id: 'seed:private:cig' });
    const b = await renderScreen(<PrivateTracker />);
    expect(mockHeld.size).toBe(2);
    expect(new Set([...mockHeld]).size).toBe(2);
    await a.unmount();
    // The first one is gone and its key with it. The second still blocks screenshots.
    expect(mockHeld.has(keysA[0]!)).toBe(false);
    expect(mockHeld.size).toBe(1);
    await b.unmount();
    expect(mockHeld.size).toBe(0);
  });

  it('PRIV-30 the block goes off while another screen covers it, and comes back when it is showing again', async () => {
    seeded();
    await renderScreen(<PrivateLog />);
    expect(mockHeld.size).toBe(1);
    await act(async () => setFocused(false));
    expect(mockHeld.size).toBe(0);
    await act(async () => setFocused(true));
    expect(mockHeld.size).toBe(1);
  });
});

describe('the lock follows focus', () => {
  it('PRIV-31 covering the log (a screen pushed on top) locks it, and showing it again asks the phone again', async () => {
    seeded();
    jest.useFakeTimers({ now: Date.now() });
    await renderScreen(<PrivateLog />);
    await act(async () => { await Promise.resolve(); });
    expect(usePrivateLock.getState().open).toBe(true);
    expect(screen.getByText('Cigarettes')).toBeTruthy();
    const auth = (jest.requireMock('expo-local-authentication') as { authenticateAsync: jest.Mock }).authenticateAsync;
    auth.mockClear();
    await act(async () => setFocused(false));
    expect(usePrivateLock.getState().open).toBe(true);
    await act(async () => { jest.advanceTimersByTime(HANDOVER_MS); });
    expect(usePrivateLock.getState().open).toBe(false);
    expect(screen.queryByText('Cigarettes')).toBeNull();
    // Not showing, so it does not ask on its own.
    expect(auth).not.toHaveBeenCalled();
    await act(async () => setFocused(true));
    await act(async () => { await Promise.resolve(); });
    expect(auth).toHaveBeenCalledTimes(1);
    expect(usePrivateLock.getState().open).toBe(true);
    jest.useRealTimers();
  });
});

describe('Add and edit go back, they do not stack screens', () => {
  const unlocked = async () => { await unlockPrivate(); };

  it('PRIV-32 saving a new tracker goes back once and pushes nothing', async () => {
    await unlocked();
    await renderScreen(<PrivateAdd />);
    await fireEvent.press(screen.getByLabelText('Use Sugar'));
    await fireEvent.press(screen.getByText('Add tracker'));
    expect(mocked.router.back).toHaveBeenCalledTimes(1);
    expect(mocked.router.push).not.toHaveBeenCalled();
    expect(mocked.router.navigate).not.toHaveBeenCalled();
  });

  it('PRIV-32 saving, archiving and deleting an existing tracker each go back once', async () => {
    seeded();
    await unlocked();
    mocked.useLocalSearchParams.mockReturnValue({ id: 'seed:private:cig' });
    const view = await renderScreen(<PrivateAdd />);
    await fireEvent.press(screen.getByText('Save'));
    expect(mocked.router.back).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByText('Archive'));
    expect(mocked.router.back).toHaveBeenCalledTimes(2);
    expect(usePrivate.getState().trackers.find((t) => t.id === 'seed:private:cig')!.archived).toBe(true);
    await view.unmount();
    usePrivate.getState().archiveTracker('seed:private:cig', false);
    await renderScreen(<PrivateAdd />);
    await fireEvent.press(screen.getByText('Delete'));
    await fireEvent.press(screen.getAllByText('Delete').slice(-1)[0]!);
    expect(mocked.router.back).toHaveBeenCalledTimes(3);
    expect(mocked.router.push).not.toHaveBeenCalled();
    expect(usePrivate.getState().trackers.find((t) => t.id === 'seed:private:cig')!.deletedAt).not.toBeNull();
  });

  it('PRIV-32 with nothing to go back to, it replaces the screen with the log once', async () => {
    mocked.router.canGoBack.mockReturnValue(false);
    await unlocked();
    await renderScreen(<PrivateAdd />);
    await fireEvent.press(screen.getByLabelText('Use Sugar'));
    await fireEvent.press(screen.getByText('Add tracker'));
    expect(mocked.router.back).not.toHaveBeenCalled();
    expect(mocked.router.replace).toHaveBeenCalledTimes(1);
    expect(mocked.router.replace).toHaveBeenCalledWith('/PrivateLog');
  });
});

describe('the log toast and the words on screen', () => {
  it('PRIV-34 the "Logged for" toast does not outlive the lock', async () => {
    seeded();
    await unlockPrivate();
    await renderScreen(<><PrivateLog /><ToastHost /></>);
    await fireEvent.press(screen.getAllByText('Log')[1]!);
    expect(await screen.findByText('Logged for Cigarettes')).toBeTruthy();
    await act(async () => lockPrivate());
    expect(screen.queryByText('Logged for Cigarettes')).toBeNull();
    expect(await screen.findByText('Locked')).toBeTruthy();
    expect(screen.queryByText('Undo')).toBeNull();
  });

  it('PRIV-35 the icon choices are named in plain words', async () => {
    await unlockPrivate();
    await renderScreen(<PrivateAdd />);
    for (const word of ['Dot', 'Lock', 'Leaf', 'Cup', 'Glass', 'Cigarette', 'Phone', 'Game', 'Candy', 'Pill', 'Moon', 'Star']) {
      expect(screen.getByRole('radio', { name: word })).toBeTruthy();
    }
    expect(screen.queryByLabelText('dot')).toBeNull();
  });

  it('PRIV-36 in dark mode the Log button uses the theme colours and passes contrast', async () => {
    useSettings.setState({ appearance: 'dark' });
    seeded();
    await unlockPrivate();
    mocked.useLocalSearchParams.mockReturnValue({ id: 'seed:private:cig' });
    await renderScreen(<PrivateTracker />);
    const button = await waitFor(() => screen.getByRole('button', { name: 'Log' }));
    const flat = (s: unknown): Record<string, unknown> => (Array.isArray(s) ? Object.assign({}, ...s.map(flat)) : ((s as Record<string, unknown>) ?? {}));
    const bg = flat(typeof button.props.style === 'function' ? button.props.style({ pressed: false }) : button.props.style).backgroundColor as string;
    expect(bg).toBe(dark.ink);
    const lum = (hex: string) => {
      const n = parseInt(hex.replace('#', ''), 16);
      const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
      return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
    };
    const ratio = (a: string, b: string) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi! + 0.05) / (lo! + 0.05); };
    expect(ratio(dark.ink, dark.onink)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(bg, dark.paper)).toBeGreaterThanOrEqual(3);
  });
});
