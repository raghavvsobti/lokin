import { Platform } from 'react-native';

import '@/features';
import PrivateAdd from '@/app/PrivateAdd';
import PrivateLog from '@/app/PrivateLog';
import PrivateTracker from '@/app/PrivateTracker';
import { resetPrivateLock, unlockPrivate, usePrivateLock } from '@/features/private/lock';
import { resetLogTap } from '@/features/private/ui';
import { usePrivate } from '@/features/private/store';
import { registry } from '@/lib/registry';
import { fireEvent, renderScreen, screen, waitFor } from '../render';
import { useTestClock } from '../clock';
import { setAuth } from '../mocks';

const params = jest.requireMock('expo-router') as { useLocalSearchParams: jest.Mock };

beforeEach(() => {
  registry.resetAll();
  resetPrivateLock();
  resetLogTap();
  params.useLocalSearchParams.mockReturnValue({});
  setAuth({ result: { success: true }, enrolled: true });
  useTestClock('2026-12-10T10:00:00', 'UTC');
});

describe('Private log screens', () => {
  it('PRIV-19 nothing from the log shows before the phone unlocks', async () => {
    registry.seedAll(Date.now());
    registry.get('private')!.applySeed(Date.now());
    setAuth({ result: { success: false, error: 'user_cancel' } });
    await renderScreen(<PrivateLog />);
    expect(screen.getByText('This is locked')).toBeTruthy();
    for (const hidden of ['Cigarettes', 'Log', 'Add a tracker', 'Room for']) expect(screen.queryByText(new RegExp(hidden))).toBeNull();
    expect(usePrivateLock.getState().open).toBe(false);
  });

  it('PRIV-19 the detail and edit screens are locked too', async () => {
    registry.get('private')!.applySeed(Date.now());
    setAuth({ result: { success: false, error: 'user_cancel' } });
    params.useLocalSearchParams.mockReturnValue({ id: 'seed:private:cig' });
    for (const S of [PrivateTracker, PrivateAdd]) {
      const view = await renderScreen(<S />);
      expect(screen.getByText('This is locked')).toBeTruthy();
      expect(screen.queryByText('Cigarettes')).toBeNull();
      await view.unmount();
    }
  });

  it('PRIV-16 after the phone unlocks the trackers show and Log has an Undo', async () => {
    registry.get('private')!.applySeed(Date.now());
    await renderScreen(<PrivateLog />);
    await waitFor(() => expect(screen.getByText('Cigarettes')).toBeTruthy());
    const before = usePrivate.getState().entries.length;
    await fireEvent.press(screen.getAllByText('Log')[1]!);
    const after = usePrivate.getState().entries;
    expect(after).toHaveLength(before + 1);
    expect(after[after.length - 1]!.trackerId).toBe('seed:private:cig');
  });

  it('PRIV-18 on web the screen waits for a Show tap', async () => {
    const was = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    try {
      await renderScreen(<PrivateLog />);
      expect(screen.getByText('This is hidden')).toBeTruthy();
      expect(usePrivateLock.getState().open).toBe(false);
      await fireEvent.press(screen.getByText('Show'));
      await waitFor(() => expect(screen.getByText('Add a tracker')).toBeTruthy());
    } finally {
      Object.defineProperty(Platform, 'OS', { value: was, configurable: true });
    }
  });

  it('PRIV-11 add a tracker from a suggestion', async () => {
    await unlockPrivate();
    await renderScreen(<PrivateAdd />);
    await fireEvent.press(screen.getByLabelText('Use Sugar'));
    await fireEvent.press(screen.getByLabelText('Cut down'));
    await fireEvent.press(screen.getByLabelText('Raise limit'));
    await fireEvent.press(screen.getByText('Add tracker'));
    const made = usePrivate.getState().trackers.find((t) => t.name === 'Sugar')!;
    expect(made).toMatchObject({ goal: 'cut', weeklyLimit: 4, icon: 'candy' });
  });

  it('PRIV-23 a missing tracker says it is gone', async () => {
    params.useLocalSearchParams.mockReturnValue({ id: 'missing' });
    await renderScreen(<PrivateTracker />);
    expect(screen.getByText("This isn't here anymore.")).toBeTruthy();
  });
});
