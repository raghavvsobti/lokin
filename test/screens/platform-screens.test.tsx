/* PLATFORM component rows (docs/specs/PLATFORM.md): Store, Auth, Stats and Privacy checked on real screens. */
import '@/features';
import { router } from 'expo-router';
import { act } from '@testing-library/react-native';
import { Component, type ReactNode } from 'react';
import { AppState, Text } from 'react-native';

import { ErrorBoundary } from '@/app/_layout';
import Brain from '@/app/brain';
import Inbox from '@/app/Inbox';
import Login from '@/app/Login';
import Passphrase from '@/app/Passphrase';
import Settings from '@/app/Settings';
import Setup from '@/app/Setup';
import Sips from '@/app/Sips';
import { useAlarms } from '@/features/alarms/store';
import { newAlarm, saveAlarm } from '@/features/alarms/actions';
import { useGrow } from '@/features/grow/store';
import { useManifest } from '@/features/manifest/store';
import { useNotes } from '@/features/notes/store';
import { useSupplies } from '@/features/supplies/store';
import { useZen } from '@/features/zen/store';
import { Gate } from '@/lib/gate';
import { inboxAdd, useInbox } from '@/lib/inbox';
import { registry } from '@/lib/registry';
import { empty, setSettings, useSettings } from '@/lib/settings';
import { dayKey } from '@/lib/time';
import { setAuth } from '../mocks';
import { fireEvent, renderScreen, screen, waitFor } from '../render';
import { useTestClock } from '../clock';
import { asAndroid } from '../mocks';

// These flows are the Android wording (fingerprint, PIN). Jest itself runs as iOS.
beforeEach(asAndroid);

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined), isAvailableAsync: async () => true }));
jest.mock('@expo-google-fonts/inter', () => ({ useFonts: () => [true], Inter_400Regular: 1, Inter_500Medium: 1, Inter_600SemiBold: 1, Inter_700Bold: 1 }));
jest.mock('@expo-google-fonts/gabarito', () => ({ Gabarito_600SemiBold: 1, Gabarito_700Bold: 1, Gabarito_800ExtraBold: 1 }));

const mockSeg: { current: string[] } = { current: ['index'] };
jest.mock('expo-router', () => {
  const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), navigate: jest.fn(), canGoBack: jest.fn(() => true) };
  return { router, useSegments: () => mockSeg.current, useRouter: () => router, useLocalSearchParams: jest.fn(() => ({})), Link: ({ children }: { children: unknown }) => children, Redirect: () => null, Stack: { Screen: () => null } };
});

const auth = jest.requireMock('expo-local-authentication') as { authenticateAsync: jest.Mock };
let change: (s: string) => void = () => undefined;

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true, name: 'Sam' });
  mockSeg.current = ['index'];
  jest.clearAllMocks();
  auth.authenticateAsync.mockImplementation(async () => ({ success: true }));
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, fn: (s: string) => void) => {
    change = fn;
    return { remove: jest.fn() };
  }) as never);
});
afterEach(() => jest.restoreAllMocks());

const app = () => <Gate><Text>Private note title</Text></Gate>;

describe('PLATFORM Store component rows', () => {
  it('PLATFORM-Store-05 with own entries the Sample data row says to clear data first and changes nothing', async () => {
    useNotes.getState().create(null);
    const before = JSON.stringify(registry.snapshotAll());
    await renderScreen(<Settings />);
    expect(screen.getByText('Clear your data first.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Sample data'));
    expect(useSettings.getState().demo).toBe(false);
    expect(JSON.stringify(registry.snapshotAll())).toBe(before);
  });
});

describe('PLATFORM Auth component rows', () => {
  it('PLATFORM-Auth-01 on a fresh install Start on this phone asks for a name and then signs in locally', async () => {
    useSettings.setState(empty());
    await renderScreen(<Login />);
    expect(useSettings.getState().mode).toBe('none');
    await fireEvent.press(screen.getByText('Start on this phone'));
    expect(screen.getByLabelText('Name').props.value).toBe('');
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Sam');
    await fireEvent.press(screen.getByText('Continue'));
    expect(useSettings.getState().mode).toBe('local');
    expect(router.replace).toHaveBeenCalledWith('/Onboard');
  });

  it('PLATFORM-Auth-02 on a fresh install there is no fingerprint sign in and nothing signs in', async () => {
    useSettings.setState(empty());
    await renderScreen(<Login />);
    expect(screen.queryByText('Unlock with fingerprint')).toBeNull();
    expect(auth.authenticateAsync).not.toHaveBeenCalled();
    expect(useSettings.getState().mode).toBe('none');
  });

  it('PLATFORM-Auth-04 signed out, opening Passphrase shows no phrase and creates none', async () => {
    useSettings.setState({ ...empty(), mode: 'none' });
    await renderScreen(<Passphrase />);
    expect(screen.getByText('Your data lives on this phone only.')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/recovery|copy/i);
    expect((jest.requireMock('expo-secure-store') as { __keys(): string[] }).__keys()).toEqual([]);
  });

  it('PLATFORM-Auth-05 with app lock on and no screen lock on the phone the Gate stays locked and offers Open settings', async () => {
    setAuth({ enrolled: false });
    useSettings.setState({ appLock: true });
    await renderScreen(app());
    expect(await screen.findByText('Set up a screen lock in your phone settings to use app lock.')).toBeTruthy();
    expect(screen.getByText('Open settings')).toBeTruthy();
  });

  it('PLATFORM-Auth-07 backgrounded for 30 seconds with a 60 second grace shows no prompt on return', async () => {
    useSettings.setState({ appLock: true, lockAfterSec: 60 });
    useTestClock('2026-12-10T10:00', 'UTC');
    await renderScreen(app());
    await waitFor(() => expect(screen.queryByLabelText('Unlock with fingerprint')).toBeNull());
    auth.authenticateAsync.mockClear();
    await act(async () => { change('background'); });
    useTestClock('2026-12-10T10:00:30', 'UTC');
    await act(async () => { change('active'); });
    expect(auth.authenticateAsync).not.toHaveBeenCalled();
  });

  it('PLATFORM-Auth-08 backgrounded for 90 seconds with a 60 second grace prompts on return', async () => {
    useSettings.setState({ appLock: true, lockAfterSec: 60 });
    useTestClock('2026-12-10T10:00', 'UTC');
    await renderScreen(app());
    await waitFor(() => expect(screen.queryByLabelText('Unlock with fingerprint')).toBeNull());
    auth.authenticateAsync.mockClear();
    await act(async () => { change('background'); });
    useTestClock('2026-12-10T10:01:30', 'UTC');
    await act(async () => { change('active'); });
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);
  });

  it('PLATFORM-Auth-09 while the lock shows, the screens under it are hidden from the accessibility tree', async () => {
    auth.authenticateAsync.mockImplementation(async () => ({ success: false, error: 'user_cancel' }));
    useSettings.setState({ appLock: true });
    await renderScreen(app());
    expect(await screen.findByLabelText('Unlock with fingerprint')).toBeTruthy();
    expect(screen.queryByText('Private note title')).toBeNull();
    expect(screen.getByText('Private note title', { includeHiddenElements: true })).toBeTruthy();
  });

  it('PLATFORM-Auth-09 after unlock the screens are visible again', async () => {
    useSettings.setState({ appLock: true });
    await renderScreen(app());
    await waitFor(() => expect(screen.queryByLabelText('Unlock with fingerprint')).toBeNull());
    expect(screen.getByText('Private note title')).toBeTruthy();
  });

  it('PLATFORM-Auth-10 turning App lock on with no screen lock says why and the switch stays off', async () => {
    setAuth({ enrolled: false });
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('App lock'));
    expect(await screen.findByText('Set up a fingerprint or PIN in your phone settings first.')).toBeTruthy();
    expect(useSettings.getState().appLock).toBe(false);
  });
});

describe('PLATFORM Stats component rows', () => {
  it('PLATFORM-Stats-05 with no zen, manifest or skills the Brain rows show their empty trail', async () => {
    useGrow.setState({ ...useGrow.getState(), skills: [] });
    await renderScreen(<Brain />);
    for (const t of ['9 days', 'Said 12 days', '3 skills']) expect(screen.queryByText(t)).toBeNull();
    expect(screen.getByText('No skills')).toBeTruthy();
    expect(screen.getAllByText('Start').length).toBeGreaterThanOrEqual(2);
  });

  it('PLATFORM-Stats-06 adding a skill, a manifest day and a zen day changes the Brain trails to the real counts', async () => {
    const day = dayKey();
    await renderScreen(<Brain />);
    await act(async () => {
      useGrow.getState().addSkill('Guitar', 10);
      useManifest.setState({ lit: [day] } as never);
      useZen.getState().listen(day, 11 * 60);
    });
    expect(await screen.findByText('1 skill')).toBeTruthy();
    expect(screen.getByText('Said 1 day')).toBeTruthy();
    expect(screen.getByText('1 day')).toBeTruthy();
  });

  it('PLATFORM-Stats-07 Settings counts wake-up calls and drops to 1 on when one is turned off', async () => {
    await act(async () => {
      await saveAlarm(newAlarm({ label: 'A' }));
      await saveAlarm(newAlarm({ label: 'B' }));
    });
    await renderScreen(<Settings />);
    expect(await screen.findByText('2 on')).toBeTruthy();
    await act(async () => {
      const first = useAlarms.getState().alarms[0];
      await saveAlarm({ ...first, on: false });
    });
    expect(await screen.findByText('1 on')).toBeTruthy();
  });

  it('PLATFORM-Stats-08 Sips shows 2 low when two coffee or tea supplies are below their remind level', async () => {
    useTestClock('2026-12-10T10:00', 'UTC');
    const s = useSupplies.getState();
    for (const name of ['Coffee beans', 'Green tea']) {
      const id = s.add({ name, kind: 'Groceries', lastsDays: 10, lastsManual: true });
      useSupplies.getState().addPurchase(id, { date: '2026-12-01' });
    }
    await renderScreen(<Sips />);
    expect(screen.getByText('2 low')).toBeTruthy();
  });

  it('PLATFORM-Stats-18 Settings and the Inbox show the same Pings count', async () => {
    const { usePings, PING_ROWS } = require('@/lib/notify') as typeof import('@/lib/notify');
    PING_ROWS.forEach((r, i) => usePings.getState().setRow(r.id, i < 4));
    inboxAdd({ key: 'water:1', fireAt: 1, kind: 'water', title: 'Water check', body: 'A glass now', to: 'Water', source: 'delivered' });
    const a = await renderScreen(<Settings />);
    expect(screen.getByText('4 on')).toBeTruthy();
    await a.unmount();
    await renderScreen(<Inbox />);
    expect(screen.getByText('4 on')).toBeTruthy();
    useInbox.setState({ items: [] });
  });
});

describe('PLATFORM Privacy component rows', () => {
  it('PLATFORM-Privacy-04 before any export the Export row says Never', async () => {
    await renderScreen(<Settings />);
    expect(screen.getByText('Export everything')).toBeTruthy();
    expect(screen.getByText('Never')).toBeTruthy();
  });

  it('PLATFORM-Privacy-05 after an export the Export row says Last export just now', async () => {
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('Export everything'));
    await fireEvent.press(screen.getAllByText('Export everything').slice(-1)[0]);
    await waitFor(() => expect(screen.getByText('Last export just now')).toBeTruthy());
  });
});

describe('PLATFORM Notify and Obs component rows', () => {
  it('PLATFORM-Notify-15 when the phone has denied notifications the Setup switch shows off', async () => {
    const notif = jest.requireMock('expo-notifications') as { getPermissionsAsync: jest.Mock };
    notif.getPermissionsAsync.mockImplementation(async () => ({ granted: false, status: 'denied', canAskAgain: false }));
    await renderScreen(<Setup />);
    expect(await screen.findByRole('switch', { name: 'Notifications, off' })).toBeTruthy();
    expect(screen.queryByRole('switch', { name: 'Notifications, on' })).toBeNull();
  });

  it('PLATFORM-Notify-20 on a fresh install the Inbox says nothing is here and has no unread count', async () => {
    expect(useInbox.getState().items).toEqual([]);
    await renderScreen(<Inbox />);
    expect(screen.getByText('Quiet in here.')).toBeTruthy();
    expect(screen.getByText('Pings you get show up here. For now it is just you.')).toBeTruthy();
    expect(screen.getByText('Nothing yet')).toBeTruthy();
    expect(screen.queryByText(/\d+ new/)).toBeNull();
  });

  it('PLATFORM-Obs-01 a screen that throws on render shows "Something broke. Your data is safe." and Retry brings it back', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let broken = true;
    const Bomb = () => {
      if (broken) throw new Error('boom');
      return <Text>Screen is back</Text>;
    };
    class Boundary extends Component<{ children: ReactNode }, { error: Error | null }> {
      state = { error: null as Error | null };
      static getDerivedStateFromError(error: Error) { return { error }; }
      render() {
        return this.state.error ? <ErrorBoundary error={this.state.error} retry={() => this.setState({ error: null })} /> : this.props.children;
      }
    }
    await renderScreen(<Boundary><Bomb /></Boundary>);
    expect(screen.getByText('Something broke. Your data is safe.')).toBeTruthy();
    broken = false;
    await fireEvent.press(screen.getByText('Retry'));
    expect(await screen.findByText('Screen is back')).toBeTruthy();
  });
});
