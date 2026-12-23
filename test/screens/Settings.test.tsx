import '@/features/alarms/store';
import '@/features/alarms/selectors';
import '@/features/shell/selectors';
import '@/features/kids/selectors';
import '@/features/kids/store';
import '@/features/pending-stats';
import { router } from 'expo-router';
import { act } from '@testing-library/react-native';
import { Platform } from 'react-native';

import Settings from '@/app/Settings';
import { buildExport } from '@/features/shell/export';
import { useUpdate } from '@/features/shell/ota';
import { useHabits } from '@/features/habits/store';
import { useNotes } from '@/features/notes/store';
import { registry } from '@/lib/registry';
import { empty, setSettings, useSettings } from '@/lib/settings';
import { useInbox } from '@/lib/inbox';
import { useCloud } from '@/lib/cloud';
import { storage } from '@/lib/storage';
import { eraseThisPhone } from '@/lib/erase';
import { queuePicked, setAuth, wallDate } from '../mocks';
import { fireEvent, renderScreen, screen, waitFor } from '../render';
import { asAndroid } from '../mocks';

// These flows are the Android wording (fingerprint, PIN). Jest itself runs as iOS.
beforeEach(asAndroid);

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined), isAvailableAsync: async () => true }));
const share = (jest.requireMock('expo-sharing') as { shareAsync: jest.Mock }).shareAsync;

// Real network and native calls stay out of a screen test: only the state the row reads is real.
jest.mock('@/features/shell/ota', () => ({
  ...jest.requireActual('@/features/shell/ota'),
  checkForUpdate: jest.fn(),
  applyUpdate: jest.fn(),
}));
const otaMock = jest.requireMock('@/features/shell/ota') as { checkForUpdate: jest.Mock; applyUpdate: jest.Mock };

const auth = jest.requireMock('expo-local-authentication') as { authenticateAsync: jest.Mock };

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useCloud.setState({ user: null });
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true, name: 'Sam' });
  useUpdate.setState({ status: 'idle', apkUrl: null });
  jest.clearAllMocks();
});

describe('Settings', () => {
  it('START-Settings-03 shows nobody else on a fresh phone and no sync time', async () => {
    useSettings.setState({ ...empty(), mode: 'local', onboarded: true });
    await renderScreen(<Settings />);
    const text = JSON.stringify(screen.toJSON());
    expect(text).not.toMatch(/Raghhav|Mira|Synced|Encrypted|recovery/i);
  });

  it('START-Settings-04 renames and shows the first character', async () => {
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('Sam'));
    await fireEvent.changeText(screen.getByLabelText('Name'), 'Sam 🙂');
    await fireEvent.press(screen.getByText('Save'));
    expect(useSettings.getState().name).toBe('Sam 🙂');
    expect(screen.getByText('S')).toBeTruthy();
  });

  it('START-Settings-05 shows a person glyph for an empty name', async () => {
    useSettings.setState({ name: '' });
    await renderScreen(<Settings />);
    expect(screen.getByText('Add your name')).toBeTruthy();
  });

  it('START-Settings-06 asks once when turning app lock on', async () => {
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('App lock'));
    await waitFor(() => expect(useSettings.getState().appLock).toBe(true));
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);
  });

  it('LOCK-Wait-01 the wait toggle shows only with app lock on, and switches between at once and one minute', async () => {
    await renderScreen(<Settings />);
    expect(screen.queryByText('Wait a minute before locking')).toBeNull();
    await act(async () => { useSettings.getState().set({ appLock: true }); });
    expect(screen.getByText('Locks the moment you leave')).toBeTruthy();
    await fireEvent.press(screen.getByText('Wait a minute before locking'));
    expect(useSettings.getState().lockAfterSec).toBe(60);
    expect(screen.getByText('Locks after 1 minute away')).toBeTruthy();
    await fireEvent.press(screen.getByText('Wait a minute before locking'));
    expect(useSettings.getState().lockAfterSec).toBe(0);
  });

  it('START-Settings-07 says what to do when the phone has no lock', async () => {
    setAuth({ enrolled: false });
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('App lock'));
    expect(await screen.findByText('Set up a fingerprint or PIN in your phone settings first.')).toBeTruthy();
    expect(useSettings.getState().appLock).toBe(false);
  });

  it('START-Settings-30 a phone with no account has no Sign out row to dead-end on', async () => {
    await renderScreen(<Settings />);
    expect(screen.queryByText('Sign out')).toBeNull();
    expect(screen.getByText('Erase this phone')).toBeTruthy();
  });

  it('START-Settings-08 asks before signing out, and cancel changes nothing', async () => {
    useCloud.setState({ user: { id: 'u1', email: 'a@b.co', name: 'A' } as never });
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('Sign out'));
    expect(screen.getByText('Sign out of Betterish?')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(useSettings.getState().mode).toBe('local');
  });

  it('START-Settings-09 signing out keeps the data and opens Login', async () => {
    useCloud.setState({ user: { id: 'u1', email: 'a@b.co', name: 'A' } as never });
    useHabits.getState().add({ name: 'Read', short: 'Read', time: 480, days: Array(7).fill(true), pauseIn: [], counts: true, icon: 'Book' });
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('Sign out'));
    await fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    expect(useSettings.getState().mode).toBe('none');
    expect(useHabits.getState().habits).toHaveLength(1);
    expect(router.replace).toHaveBeenCalledWith('/Login');
  });

  it('START-Settings-10 erase empties every store and removes every Betterish key', async () => {
    useHabits.getState().add({ name: 'Read', short: 'Read', time: 480, days: Array(7).fill(true), pauseIn: [], counts: true, icon: 'Book' });
    await eraseThisPhone();
    expect(registry.list().every((e) => e.name === 'settings' || e.isEmpty())).toBe(true);
    expect(await storage.keys('lokin.')).toEqual([]);
  });

  it('START-Settings-11 arms Delete only for the typed word', async () => {
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('Erase this phone'));
    const field = screen.getByLabelText('Type delete to confirm');
    await fireEvent.changeText(field, 'delet');
    expect(screen.getByRole('button', { name: 'Delete everything' }).props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(field, ' Delete ');
    expect(screen.getByRole('button', { name: 'Delete everything' }).props.accessibilityState.disabled).toBeFalsy();
  });

  it('START-Settings-12 disarms Delete after 60 seconds', async () => {
    jest.useFakeTimers();
    try {
      await renderScreen(<Settings />);
      await fireEvent.press(screen.getByText('Erase this phone'));
      expect(screen.getByLabelText('Type delete to confirm')).toBeTruthy();
      await act(async () => { jest.advanceTimersByTime(60_001); });
      expect(screen.queryByLabelText('Type delete to confirm')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('START-Settings-13 and START-Demo-10 remove sample data after the right question', async () => {
    registry.seedAll(Date.now());
    setSettings({ demo: true });
    await renderScreen(<Settings />);
    expect(screen.getAllByText('Sample data').length).toBe(2);
    await fireEvent.press(screen.getAllByText('Sample data').slice(-1)[0]);
    expect(screen.getByText('Anything you added while trying it goes too.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Remove sample data' }));
    await waitFor(() => expect(useSettings.getState().demo).toBe(false));
    expect(useHabits.getState().habits).toHaveLength(0);
    // D7: the person lands on an empty Today (First content), not on a Settings page of nothing.
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  it('START-Setup-04 Permissions opens Setup as a Settings page (Done, back to Settings)', async () => {
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('Permissions'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Setup', params: { from: 'Settings' } }));
  });

  it('START-Settings-01 counts the wake-up calls that are on', async () => {
    const { saveAlarm, newAlarm } = require('@/features/alarms/actions') as typeof import('@/features/alarms/actions');
    await renderScreen(<Settings />);
    expect(screen.getByText('None')).toBeTruthy();
    await act(async () => {
      for (const label of ['A', 'B', 'C']) await saveAlarm(newAlarm({ label }));
      await saveAlarm(newAlarm({ label: 'Off one', on: false }));
    });
    expect(await screen.findByText('3 on')).toBeTruthy();
  });

  it('START-Settings-02 counts the Pings rows that are on', async () => {
    const { usePings, PING_ROWS } = require('@/lib/notify') as typeof import('@/lib/notify');
    await act(async () => {
      PING_ROWS.forEach((r, i) => usePings.getState().setRow(r.id, i < 4));
    });
    await renderScreen(<Settings />);
    expect(screen.getByText('4 on')).toBeTruthy();
    await act(async () => {
      PING_ROWS.forEach((r) => usePings.getState().setRow(r.id, false));
    });
    expect(await screen.findByText('All off')).toBeTruthy();
  });

  it('Q-H3 the emergency card on lock switch is off by default and turns on', async () => {
    await renderScreen(<Settings />);
    expect(useSettings.getState().emergencyOnLock).toBe(false);
    await fireEvent.press(screen.getByRole('switch', { name: 'Emergency card on lock screen, off' }));
    expect(useSettings.getState().emergencyOnLock).toBe(true);
    expect(screen.getByRole('switch', { name: 'Emergency card on lock screen, on' })).toBeTruthy();
  });

  it('START-Settings-14 disables sample data while the phone holds data', async () => {
    useNotes.getState().create(null);
    await renderScreen(<Settings />);
    expect(screen.getByText('Clear your data first.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Sample data'));
    expect(useSettings.getState().demo).toBe(false);
  });

  it('START-Settings-15 saves quiet hours from the pickers', async () => {
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('Quiet hours'));
    queuePicked(wallDate(2026, 12, 10, 1380));
    await fireEvent.press(screen.getByLabelText(/^From/));
    queuePicked(wallDate(2026, 12, 10, 420));
    await fireEvent.press(screen.getByLabelText(/^To/));
    await waitFor(() => expect(useSettings.getState()).toMatchObject({ quietFromMin: 1380, quietToMin: 420 }));
  });

  it('START-Settings-16 shows quiet hours in 24 hour time', async () => {
    useSettings.setState({ timeFormat: '24h' });
    await renderScreen(<Settings />);
    expect(screen.getByText('22:00 to 06:00')).toBeTruthy();
  });

  it('START-Settings-17 has no tab bar and goes back to Today', async () => {
    await renderScreen(<Settings />);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByLabelText('Back to Today')).toBeTruthy();
  });

  it('START-Settings-20 says data is on this phone, with no sync time', async () => {
    await renderScreen(<Settings />);
    expect(screen.getByText('Only on this phone. Not syncing yet.')).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/ago|Synced/);
  });

  it('START-Settings-23 exports one file with the schema and every store, then shows the time', async () => {
    useHabits.getState().add({ name: 'Read', short: 'Read', time: 480, days: Array(7).fill(true), pauseIn: [], counts: true, icon: 'Book' });
    const file = buildExport(1000);
    expect(Object.keys(file.data).sort()).toEqual(registry.list().map((e) => e.name).sort());
    expect(Object.keys(file.manifest.schema).sort()).toEqual(registry.list().map((e) => e.name).sort());
    expect(JSON.stringify(file)).not.toContain('"demo"');
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('Export everything'));
    await fireEvent.press(screen.getAllByText('Export everything').slice(-1)[0]);
    await waitFor(() => expect(share).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByText('Last export just now')).toBeTruthy());
    expect(useInbox.getState().items).toEqual([]);
  });

  it('START-Settings-26 the update row checks, then applies what it found', async () => {
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('Check for updates'));
    expect(otaMock.checkForUpdate).toHaveBeenCalledTimes(1);
    await act(async () => { useUpdate.setState({ status: 'ota-ready', apkUrl: null }); });
    expect(screen.getByText('Tap to restart with the update')).toBeTruthy();
    expect(screen.getByText('Restart')).toBeTruthy();
    await fireEvent.press(screen.getByText('Check for updates'));
    expect(otaMock.applyUpdate).toHaveBeenCalledTimes(1);
    expect(otaMock.checkForUpdate).toHaveBeenCalledTimes(1);
  });

  it('START-Settings-27 is not shown on the web', async () => {
    Platform.OS = 'web';
    try {
      await renderScreen(<Settings />);
      expect(screen.queryByText('Check for updates')).toBeNull();
    } finally {
      Platform.OS = 'android';
    }
  });

  it('START-Settings-25 app lock row says its state', async () => {
    useSettings.setState({ appLock: true });
    await renderScreen(<Settings />);
    expect(screen.getAllByText('On').length).toBeGreaterThan(0);
  });

  it('START-Widget-01 opens the widgets screen from Settings', async () => {
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getByText('Home screen widgets'));
    expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/Widget' }));
  });
});
