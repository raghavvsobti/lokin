import '@/features/shell/selectors';
import '@/features/pending-stats';
import '@/features/water/store';
import '@/features/water/selectors';

import { Platform } from 'react-native';

import Pings from '@/app/Pings';
import { reconcile, usePings } from '@/lib/notify';
import { setStatus } from '@/lib/notify/permissions';
import { empty, useSettings } from '@/lib/settings';
import { empty as emptyNudges, useNudges } from '@/features/nudges/store';
import { ToastHost } from '@/ui';
import { act, fireEvent, renderScreen, screen, waitFor } from '../render';

jest.mock('@/lib/notify/engine', () => ({ ...jest.requireActual('@/lib/notify/engine'), reconcile: jest.fn(async () => ({})) }));
jest.mock('@/lib/notify', () => ({ ...jest.requireActual('@/lib/notify'), reconcile: jest.fn(async () => ({})) }));

const recon = reconcile as unknown as jest.Mock;

beforeEach(() => {
  usePings.setState(usePings.getInitialState(), true);
  useSettings.setState(empty());
  useNudges.setState(emptyNudges());
  setStatus({ permission: 'granted' });
  recon.mockClear();
  recon.mockImplementation(async () => ({}));
});

describe('Pings', () => {
  it('START-Pings-02 switches Water off and updates the pings once', async () => {
    await renderScreen(<Pings />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Water, on' }));
    expect(usePings.getState().on.water).toBe(false);
    expect(recon).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('switch', { name: 'Water, off' })).toBeTruthy();
  });

  it('START-Pings-04 keeps the choice and says so when the update fails', async () => {
    recon.mockRejectedValueOnce(new Error('x'));
    await renderScreen(<><Pings /><ToastHost /></>);
    await fireEvent.press(screen.getByRole('switch', { name: 'Water, on' }));
    await waitFor(() => expect(screen.getByText('Could not update pings. Try again.')).toBeTruthy());
    expect(usePings.getState().on.water).toBe(false);
  });

  it('START-Pings-05 the Water row says the real schedule, or Not set yet when water reminders are off', async () => {
    const { useWater } = require('@/features/water/store') as typeof import('@/features/water/store');
    useWater.getState().setRemind({ on: false });
    await renderScreen(<Pings />);
    expect(screen.getByText('Not set yet. Turn it on in Water.')).toBeTruthy();
    await act(async () => { useWater.getState().setRemind({ on: true, start: 540, end: 1200, gapMin: 90 }); });
    expect(await screen.findByText(/^Every 90 min, 9/)).toBeTruthy();
  });

  it('START-Pings-10 shows a banner and disables switches when notifications are off', async () => {
    setStatus({ permission: 'denied' });
    await renderScreen(<Pings />);
    expect(screen.getByText('Notifications are off. Pings cannot reach you.')).toBeTruthy();
    expect(screen.getAllByText('Allow notifications first').length).toBeGreaterThan(5);
    expect(screen.getByRole('switch', { name: 'Water, on' }).props.accessibilityState.disabled).toBe(true);
  });

  it('START-Pings-11 opens the quiet hours sheet, not an alarm', async () => {
    await renderScreen(<Pings />);
    await fireEvent.press(screen.getByText('Quiet hours'));
    expect(screen.getByText('Medicine and wishes still ring. Everything else waits and shows up as one note when quiet hours end.')).toBeTruthy();
  });

  it('START-Pings-13 says the brief batches other pings when it is on', async () => {
    await renderScreen(<Pings />);
    expect(screen.getByText('Batching low supplies, car, cards and more')).toBeTruthy();
    await fireEvent.press(screen.getByRole('switch', { name: 'Daily brief, on' }));
    expect(screen.getByText('One summary instead of many')).toBeTruthy();
  });

  it('START-Pings-14 names each switch and its state', async () => {
    await renderScreen(<Pings />);
    expect(screen.getByRole('switch', { name: 'Water, on' })).toBeTruthy();
  });

  it('lists the ten artboard rows and Heads-ups', async () => {
    await renderScreen(<Pings />);
    for (const t of ['Manifest sessions', 'Midnight wishes', 'Medicine', 'Water', 'Habits and streak at risk', 'Refill radar', 'Sip check', 'The recap', 'Squad check-ins', 'Flash cards', 'Heads-ups']) {
      expect(screen.getByText(t)).toBeTruthy();
    }
  });

  it('lists the journal and word rows', async () => {
    await renderScreen(<Pings />);
    expect(screen.getByText('Journal')).toBeTruthy();
    expect(screen.getByText('Word drop')).toBeTruthy();
  });

  it('NUDGE-24 the heads-up pills write the habit lead and update the pings', async () => {
    await renderScreen(<Pings />);
    expect(screen.getByText('Heads-up before a habit')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: '5 min' }));
    expect(useNudges.getState().habitLead).toBe(5);
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Off' })[0]!);
    expect(useNudges.getState().habitLead).toBe(0);
    await fireEvent.press(screen.getByRole('radio', { name: '10 min' }));
    expect(useNudges.getState().habitLead).toBe(10);
    expect(recon).toHaveBeenCalledTimes(3);
  });

  it('VOCAB-10 the vocabulary pills write the setting and the words row says so', async () => {
    await renderScreen(<Pings />);
    expect(screen.getByText('Vocabulary reminders a day')).toBeTruthy();
    expect(screen.getByText('Word reminders, 3 a day')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: '4' }));
    expect(useNudges.getState().wordTimes).toBe(4);
    expect(screen.getByText('Word reminders, 4 a day')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: '1' }));
    expect(useNudges.getState().wordTimes).toBe(1);
    expect(screen.getByText('Word reminders, 1 a day')).toBeTruthy();
    expect(recon).toHaveBeenCalledTimes(2);
  });

  it('NUDGE-25 the journal reminder switch turns the time off and on, and shows the time field', async () => {
    await renderScreen(<Pings />);
    expect(screen.getByText('Only if today has no page')).toBeTruthy();
    await fireEvent.press(screen.getByRole('switch', { name: 'Journal reminder, on' }));
    expect(useNudges.getState().journalAt).toBeNull();
    expect(screen.getByRole('switch', { name: 'Journal reminder, off' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('switch', { name: 'Journal reminder, off' }));
    expect(useNudges.getState().journalAt).toBe(1260);
    expect(recon).toHaveBeenCalledTimes(2);
  });

  it('TONE-70 the Tone section shows a sample line for each tone and saves the choice, Cheeky first', async () => {
    await renderScreen(<Pings />);
    expect(screen.getByText('Tone')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Cheeky' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByText('Your flame is shivering 🥶')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Gentle' }));
    expect(useNudges.getState().tone).toBe('Gentle');
    expect(screen.getByText('Gym starts in 10 minutes')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Savage' }));
    expect(useNudges.getState().tone).toBe('Savage');
    expect(screen.getByText('The dumbbells filed a missing person report')).toBeTruthy();
    expect(screen.getByText(/Savage only speaks on days you have ticked nothing/)).toBeTruthy();
    expect(recon).toHaveBeenCalledTimes(2);
  });

  it('PLATFORM-Pings-01 the test ping note talks about battery on Android and about Focus on iPhone', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const view = await renderScreen(<Pings />);
    expect(screen.getByText(/set Battery to No restrictions/)).toBeTruthy();
    view.unmount();
    jest.replaceProperty(Platform, 'OS', 'ios');
    await renderScreen(<Pings />);
    expect(screen.queryByText(/Battery/)).toBeNull();
    expect(screen.getByText(/Focus is not hiding it/)).toBeTruthy();
    jest.restoreAllMocks();
  });
});

describe('angel numbers and affirmations on Pings', () => {
  it('AFF-06 the switch and the pills write the settings', async () => {
    await renderScreen(<Pings />);
    expect(useNudges.getState()).toMatchObject({ angel: true, affirmPerDay: 3 });
    await waitFor(() => expect(screen.getByText('Angel numbers')).toBeTruthy());
    await fireEvent.press(screen.getByLabelText('Angel numbers, on'));
    expect(useNudges.getState().angel).toBe(false);
    await fireEvent.press(screen.getByRole('radio', { name: '6' }));
    expect(useNudges.getState().affirmPerDay).toBe(6);
    await fireEvent.press(screen.getAllByRole('radio', { name: 'Off' }).at(-1)!);
    expect(useNudges.getState().affirmPerDay).toBe(0);
  });
});
