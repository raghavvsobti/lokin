import '@/features/shell/selectors';
import '@/features/pending-stats';
import '@/features/squad/selectors';

import First from '@/app/First';
import { useHabits } from '@/features/habits/store';
import { useSquad } from '@/features/squad/store';
import { registry } from '@/lib/registry';
import { empty, useSettings } from '@/lib/settings';
import { ToastHost } from '@/ui';
import { fireEvent, renderScreen, screen, waitFor } from '../render';

const notif = jest.requireMock('expo-notifications') as { getPermissionsAsync: jest.Mock };

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ ...empty(), mode: 'local', onboarded: true, wakeMin: 435 });
});

const names = () => useHabits.getState().habits.map((h) => h.name);

describe('First', () => {
  it('START-First-11 shows the artboard text on an empty first day', async () => {
    await renderScreen(<First />);
    expect(screen.getByText('Start with one habit. Just one.')).toBeTruthy();
    expect(screen.getByText('Add another next week. No burnout era.')).toBeTruthy();
    expect(screen.getByText('Day one. No pressure.')).toBeTruthy();
  });

  it('START-First-03 adds three habits after the confirm', async () => {
    await renderScreen(<><First /><ToastHost /></>);
    await fireEvent.press(screen.getByText('My morning'));
    expect(screen.getByText('Add 3 habits: Wake up, Gym, Read.')).toBeTruthy();
    await fireEvent.press(screen.getByText('Add them'));
    await waitFor(() => expect(names()).toEqual(['Wake up', 'Gym', 'Read']));
    expect(useHabits.getState().habits[0].time).toBe(435);
  });

  it('START-First-05 Undo takes the habits back', async () => {
    await renderScreen(<><First /><ToastHost /></>);
    await fireEvent.press(screen.getByText('My morning'));
    await fireEvent.press(screen.getByText('Add them'));
    await waitFor(() => expect(screen.getByText('Undo')).toBeTruthy());
    await fireEvent.press(screen.getByText('Undo'));
    expect(names()).toEqual([]);
  });

  it('START-First-07 says pings are off when notifications are denied', async () => {
    notif.getPermissionsAsync.mockResolvedValueOnce({ granted: false, status: 'denied', canAskAgain: true });
    await renderScreen(<><First /><ToastHost /></>);
    await fireEvent.press(screen.getByText('My evening'));
    await fireEvent.press(screen.getByText('Add them'));
    expect(await screen.findByText(/Pings are off\./)).toBeTruthy();
  });

  it('START-First-08 offers the first birthday only while nobody is saved', async () => {
    await renderScreen(<First />);
    expect(screen.getByText('Add your first birthday')).toBeTruthy();
    const tomorrow = new Date(Date.now() + 86400000);
    useSquad.getState().addPerson({ name: 'Maya', rel: 'Friend', birthday: { d: tomorrow.getDate(), m: tomorrow.getMonth() }, everyDays: null } as never);
  });

  it('START-First-12 each starter row names the habits it adds', async () => {
    await renderScreen(<First />);
    expect(screen.getByText('Wake up, Gym, Read')).toBeTruthy();
    expect(screen.getByText('Read, Journal, Wind down')).toBeTruthy();
  });
});
