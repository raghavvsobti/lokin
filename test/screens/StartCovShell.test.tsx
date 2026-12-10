import '@/features/shell/selectors';
import '@/features/pending-stats';
import '@/features/alarms/store';
import '@/features/alarms/selectors';
import '@/features/kids/store';
import '@/features/kids/selectors';
import { AccessibilityInfo } from 'react-native';
import { router } from 'expo-router';

import Onboard from '@/app/Onboard';
import Settings from '@/app/Settings';
import { freshOnboarding } from '@/features/shell/start';
import { registry } from '@/lib/registry';
import { empty, setSettings, useSettings } from '@/lib/settings';
import { TabHeader } from '@/ui/screen';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true, name: 'Sam' });
  jest.clearAllMocks();
});
afterEach(() => jest.restoreAllMocks());

describe('Shell coverage', () => {
  it('START-TabHeader-05 on a fresh app the bell has no badge and a plain label', async () => {
    useSettings.setState({ ...empty() });
    await renderScreen(<TabHeader title="Today" />);
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeTruthy();
    expect(screen.queryByText(/^\d+\+?$/)).toBeNull();
    expect(screen.queryByLabelText(/new$/)).toBeNull();
  });

  it('START-Onb-18 moving to the next step puts screen reader focus on the new step title', async () => {
    setSettings({ mode: 'local', createdAt: 1, onboarded: false, onboarding: { ...freshOnboarding(), step: 'wake' } });
    const focus = jest.spyOn(AccessibilityInfo, 'setAccessibilityFocus').mockImplementation(() => undefined);
    jest.spyOn(require('react-native') as { findNodeHandle: unknown }, 'findNodeHandle', 'get').mockReturnValue(() => 42);
    await renderScreen(<Onboard />);
    expect(screen.getByRole('header', { name: 'When do you wake up?' })).toBeTruthy();
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(1));
    await fireEvent.press(screen.getByText('Next'));
    expect(screen.getByRole('header', { name: 'Pick a habit to start' })).toBeTruthy();
    await waitFor(() => expect(focus).toHaveBeenCalledTimes(2));
    expect(focus).toHaveBeenLastCalledWith(42);
  });
});

describe('Sample data row', () => {
  it('START-Demo-09 with demo on, Settings shows the Sample data chip and a row that opens the remove question', async () => {
    registry.seedAll(Date.now());
    setSettings({ demo: true });
    await renderScreen(<Settings />);
    const labels = screen.getAllByText('Sample data');
    expect(labels).toHaveLength(2);
    expect(screen.getByText('Fake people and numbers to look around')).toBeTruthy();
    await fireEvent.press(labels[1]);
    expect(await screen.findByText('Remove sample data?')).toBeTruthy();
  });

  it('START-Demo-10 turning sample data off asks "Remove sample data? Anything you added while trying it goes too."', async () => {
    registry.seedAll(Date.now());
    setSettings({ demo: true });
    await renderScreen(<Settings />);
    await fireEvent.press(screen.getAllByText('Sample data')[1]);
    expect(screen.getByText('Remove sample data?')).toBeTruthy();
    expect(screen.getByText('Anything you added while trying it goes too.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Cancel'));
    expect(useSettings.getState().demo).toBe(true);
    expect(router.replace).not.toHaveBeenCalled();
  });
});
