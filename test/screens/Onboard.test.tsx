import { router } from 'expo-router';

import Onboard from '@/app/Onboard';
import { useDiscover } from '@/features/discover/store';
import { registry } from '@/lib/registry';
import { empty, setSettings, useSettings, type OnboardingStep } from '@/lib/settings';
import { freshOnboarding } from '@/features/shell/start';
import { queuePicked, setAuth, wallDate } from '../mocks';
import { fireEvent, renderScreen, screen, waitFor } from '../render';
import { asAndroid } from '../mocks';

// These flows are the Android wording (fingerprint, PIN). Jest itself runs as iOS.
beforeEach(asAndroid);

const at = (step: OnboardingStep, answers: Partial<ReturnType<typeof freshOnboarding>['answers']> = {}) => {
  const o = freshOnboarding();
  setSettings({ mode: 'local', createdAt: 1, onboarding: { ...o, step, answers: { ...o.answers, ...answers } } });
};
const answers = () => useSettings.getState().onboarding!.answers;

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState(empty());
  jest.clearAllMocks();
});

describe('Onboard', () => {
  it('FIND-Onboard-10 the what-for step starts with everything picked, and leaving it with Fasting off switches Fast off', async () => {
    at('use');
    await renderScreen(<Onboard />);
    expect(screen.getByText('What do you want Betterish for?')).toBeTruthy();
    expect(screen.getByText(/1 of 5/)).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Fasting', checked: true })).toBeTruthy();
    await fireEvent.press(screen.getByText('Fasting'));
    expect(screen.getByRole('checkbox', { name: 'Fasting', checked: false })).toBeTruthy();
    await fireEvent.press(screen.getByText('Next'));
    expect(useDiscover.getState().off).toEqual(['Fast']);
    expect(useSettings.getState().onboarding?.step).toBe('wake');
  });

  it('FIND-Onboard-11 Skip on the what-for step leaves everything on', async () => {
    at('use');
    await renderScreen(<Onboard />);
    await fireEvent.press(screen.getByText('Fasting'));
    await fireEvent.press(screen.getByText('Skip'));
    expect(useDiscover.getState().off).toEqual([]);
    expect(useSettings.getState().onboarding?.step).toBe('wake');
  });

  it('START-Onb-01 starts at wake with progress', async () => {
    at('wake');
    await renderScreen(<Onboard />);
    expect(screen.getByText(/2 of 5/)).toBeTruthy();
    expect(screen.getByText('Set your day')).toBeTruthy();
    expect(screen.getByLabelText('More water')).toBeTruthy();
  });

  it('START-Onb-02 saves 7:15 and moves to habits', async () => {
    at('wake');
    await renderScreen(<Onboard />);
    queuePicked(wallDate(2026, 12, 10, 435));
    await fireEvent.press(screen.getByLabelText(/Wake up/));
    await waitFor(() => expect(answers().wakeMin).toBe(435));
    await fireEvent.press(screen.getByText('Next'));
    expect(useSettings.getState().onboarding?.step).toBe('habits');
  });

  it('START-Onb-02 Next keeps the shown 6:30 default wake time', async () => {
    at('wake');
    await renderScreen(<Onboard />);
    await fireEvent.press(screen.getByText('Next'));
    expect(answers().wakeMin).toBe(390);
  });

  it('START-Onb-21 wake time and water goal share one step: Next keeps the shown 2.5 L goal', async () => {
    at('wake');
    await renderScreen(<Onboard />);
    await fireEvent.press(screen.getByText('Next'));
    expect(answers().waterGoalMl).toBe(2500);
  });

  it('START-Onb-02 Skip on the wake step saves no time', async () => {
    at('wake');
    await renderScreen(<Onboard />);
    await fireEvent.press(screen.getByText('Skip'));
    expect(answers().wakeMin).toBeNull();
    expect(useSettings.getState().onboarding?.step).toBe('habits');
  });

  it('START-Onb-06 the birthdays step offers fasts, none picked, and saves a pick', async () => {
    at('birthdays');
    await renderScreen(<Onboard />);
    expect(screen.getByRole('checkbox', { name: 'Ekadashi', checked: false })).toBeTruthy();
    await fireEvent.press(screen.getByText('Ekadashi'));
    expect(answers().fasts).toEqual(['Ekadashi']);
  });

  it('START-Onb-03 disables a fourth habit', async () => {
    at('habits', { habitKeys: ['wake', 'gym', 'read'] });
    await renderScreen(<Onboard />);
    expect(screen.getByText('Three is plenty for now.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Water'));
    expect(answers().habitKeys).toHaveLength(3);
  });

  it('START-Onb-04 adds a custom habit as selected', async () => {
    at('habits');
    await renderScreen(<Onboard />);
    await fireEvent.changeText(screen.getByLabelText('Add your own habit'), 'Stretch');
    await fireEvent.press(screen.getByText('Add'));
    expect(answers().customHabits).toEqual(['Stretch']);
    expect(screen.getByRole('checkbox', { name: 'Stretch', checked: true })).toBeTruthy();
  });

  it('START-Onb-05 stops the water goal at 4 L', async () => {
    at('wake', { waterGoalMl: 3750 });
    await renderScreen(<Onboard />);
    await fireEvent.press(screen.getByLabelText('More water'));
    await fireEvent.press(screen.getByLabelText('More water'));
    expect(answers().waterGoalMl).toBe(4000);
    expect(screen.getByText('4 L')).toBeTruthy();
  });

  it('START-Onb-06 keeps earlier answers when going back and forward', async () => {
    at('habits', { wakeMin: 435, habitKeys: ['gym'] });
    await renderScreen(<Onboard />);
    await fireEvent.press(screen.getByLabelText('Back to Previous'));
    expect(useSettings.getState().onboarding?.step).toBe('wake');
    await fireEvent.press(screen.getByText('Next'));
    expect(answers()).toMatchObject({ wakeMin: 435, habitKeys: ['gym'] });
  });

  it('START-Onb-12 reopens at the saved step with its answers', async () => {
    at('wake', { waterGoalMl: 3000 });
    await renderScreen(<Onboard />);
    expect(screen.getByText('Set your day')).toBeTruthy();
    expect(screen.getByText('3 L')).toBeTruthy();
  });

  it('START-Onb-13 turns app lock on after one prompt', async () => {
    at('lock');
    await renderScreen(<Onboard />);
    await fireEvent.press(screen.getByRole('switch'));
    await waitFor(() => expect(useSettings.getState().appLock).toBe(true));
    const auth = jest.requireMock('expo-local-authentication') as { authenticateAsync: jest.Mock };
    expect(auth.authenticateAsync).toHaveBeenCalledTimes(1);
  });

  it('START-Onb-14 explains when the phone has no lock and still lets you go on', async () => {
    setAuth({ enrolled: false });
    at('lock');
    await renderScreen(<Onboard />);
    await fireEvent.press(screen.getByRole('switch'));
    expect(await screen.findByText(/Set up a fingerprint or PIN/)).toBeTruthy();
    expect(useSettings.getState().appLock).toBe(false);
    await fireEvent.press(screen.getByText('Next'));
    expect(router.replace).toHaveBeenCalledWith('/Setup');
  });

  it('START-Onb-15 warns about a very early wake time and lets you go on', async () => {
    at('wake', { wakeMin: 120 });
    await renderScreen(<Onboard />);
    expect(screen.getByText('That is very early. Respect.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Next'));
    expect(useSettings.getState().onboarding?.step).toBe('habits');
  });

  it('START-Passphrase-01 has no recovery phrase step', async () => {
    at('lock');
    await renderScreen(<Onboard />);
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/phrase/i);
  });
});
