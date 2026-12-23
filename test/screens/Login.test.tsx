import { router } from 'expo-router';

import Login from '@/app/Login';
import { registry } from '@/lib/registry';
import { empty, setSettings, useSettings } from '@/lib/settings';
import { setAuth } from '../mocks';
import { fireEvent, renderScreen, screen, waitFor } from '../render';
import { asAndroid } from '../mocks';

// These flows are the Android wording (fingerprint, PIN). Jest itself runs as iOS.
beforeEach(asAndroid);

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState(empty());
  jest.clearAllMocks();
});

describe('Login', () => {
  it('START-Login-02 offers Start on this phone and no fingerprint before an account exists', async () => {
    await renderScreen(<Login />);
    expect(screen.getByText('Start on this phone')).toBeTruthy();
    expect(screen.queryByText('Unlock with fingerprint')).toBeNull();
    expect(screen.queryByText('Continue with Google')).toBeNull();
  });

  it('START-Login-20 says in one line what Betterish holds, so a stranger knows within seconds', async () => {
    await renderScreen(<Login />);
    expect(screen.getByText(/Habits, birthdays, water, meds, notes and reminders/)).toBeTruthy();
  });

  it('START-Login-03 asks for a name and changes nothing', async () => {
    await renderScreen(<Login />);
    await fireEvent.press(screen.getByText('Start on this phone'));
    await fireEvent.press(screen.getByText('Continue'));
    expect(screen.getByText('Add a name to start.')).toBeTruthy();
    expect(useSettings.getState().mode).toBe('none');
  });

  it('START-Login-04 saves the trimmed name and opens onboarding at the first step', async () => {
    await renderScreen(<Login />);
    await fireEvent.press(screen.getByText('Start on this phone'));
    await fireEvent.changeText(screen.getByLabelText('Name'), '  Sam  ');
    await fireEvent.press(screen.getByText('Continue'));
    expect(useSettings.getState()).toMatchObject({ name: 'Sam', mode: 'local' });
    expect(useSettings.getState().onboarding?.step).toBe('use');
    expect(router.replace).toHaveBeenCalledWith('/Onboard');
  });

  it('START-Login-07 sample data opens Today with demo on', async () => {
    await renderScreen(<Login />);
    await fireEvent.press(screen.getByText('Try with sample data'));
    expect(useSettings.getState().demo).toBe(true);
    expect(router.replace).toHaveBeenCalledWith('/');
  });

  it('START-Login-09 unlock before onboarding finished goes to onboarding, not Today', async () => {
    setSettings({ createdAt: 1, name: 'Sam' });
    await renderScreen(<Login />);
    await fireEvent.press(screen.getByText('Unlock with fingerprint'));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/Onboard'));
  });

  it('START-Login-09 unlock with the saved step at permissions goes back to Setup', async () => {
    const { freshOnboarding } = require('@/features/shell/start') as typeof import('@/features/shell/start');
    setSettings({ createdAt: 1, name: 'Sam', onboarding: { ...freshOnboarding(), step: 'perms' } });
    await renderScreen(<Login />);
    await fireEvent.press(screen.getByText('Unlock with fingerprint'));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/Setup'));
  });

  it('START-Login-08 unlock for a finished account opens Today', async () => {
    setSettings({ createdAt: 1, name: 'Sam', onboarded: true });
    await renderScreen(<Login />);
    await fireEvent.press(screen.getByText('Unlock with fingerprint'));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(useSettings.getState().mode).toBe('local');
  });

  it('START-Login-10 says what to do when the phone has no lock', async () => {
    setAuth({ enrolled: false });
    setSettings({ createdAt: 1, onboarded: true });
    await renderScreen(<Login />);
    await fireEvent.press(screen.getByText('Unlock with fingerprint'));
    expect(await screen.findByText('Set up a fingerprint or PIN in your phone settings first.')).toBeTruthy();
    expect(useSettings.getState().mode).toBe('none');
  });

  it('START-Login-11 never prefills a name', async () => {
    setSettings({ name: 'Previous' });
    await renderScreen(<Login />);
    await fireEvent.press(screen.getByText('Start on this phone'));
    expect(screen.getByLabelText('Name').props.value).toBe('');
  });

  it('START-Login-12 promises nothing it does not do', async () => {
    await renderScreen(<Login />);
    const text = JSON.stringify(screen.toJSON());
    expect(text).not.toMatch(/Encrypted|sync|Google|backup|recovery/i);
    expect(screen.getByText('Your data stays on this phone.')).toBeTruthy();
  });

  it('START-Login-13 buttons are buttons with their own text as the label', async () => {
    await renderScreen(<Login />);
    const b = screen.getByRole('button', { name: 'Start on this phone' });
    expect(b).toBeTruthy();
  });
});
