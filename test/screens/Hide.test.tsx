import '@/features';
jest.mock('react-native-reanimated', () => ({ ...require('../reanimated-stub'), __esModule: true, useReducedMotion: () => true, default: require('../reanimated-stub').default }));

import Brain from '@/app/brain';
import Glow from '@/app/glow';
import Squad from '@/app/squad';
import Stash from '@/app/stash';
import { useDiscover } from '@/features/discover/store';
import { useSquad } from '@/features/squad/store';
import { registry } from '@/lib/registry';
import { useTestClock } from '../clock';
import { renderScreen, screen } from '../render';

beforeEach(() => { registry.resetAll(); useTestClock('2026-12-14T10:00:00', 'Asia/Dubai'); });

describe('switched-off places hide from the tabs', () => {
  it('FIND-Hide-01 Glow leaves out the Fasting row when Fast is off', async () => {
    await renderScreen(<Glow />);
    expect(screen.getByText('Fasting')).toBeTruthy();
    await screen.unmount();
    useDiscover.getState().setOn('Fast', false);
    await renderScreen(<Glow />);
    expect(screen.queryByText('Fasting')).toBeNull();
    expect(screen.getByText('Gym era')).toBeTruthy();
  });

  it('FIND-Hide-02 Stash leaves out the vault tile when Vault is off', async () => {
    await renderScreen(<Stash />);
    expect(screen.getByText('The vault')).toBeTruthy();
    await screen.unmount();
    useDiscover.getState().setOn('Vault', false);
    await renderScreen(<Stash />);
    expect(screen.queryByText('The vault')).toBeNull();
    expect(screen.getByText('Tech flex')).toBeTruthy();
  });

  it('FIND-Hide-03 Brain leaves out Zen mode when Meditate is off', async () => {
    await renderScreen(<Brain />);
    expect(screen.getByText('Zen mode')).toBeTruthy();
    await screen.unmount();
    useDiscover.getState().setOn('Meditate', false);
    await renderScreen(<Brain />);
    expect(screen.queryByText('Zen mode')).toBeNull();
    expect(screen.getByText('Journal')).toBeTruthy();
  });

  it('FIND-Hide-04 Squad leaves out Squad roulette when Roulette is off', async () => {
    for (const name of ['Asha', 'Kabir']) useSquad.getState().addPerson({ name, rel: 'Friend' });
    await renderScreen(<Squad />);
    expect(screen.getByLabelText(/^Squad roulette, /)).toBeTruthy();
    await screen.unmount();
    useDiscover.getState().setOn('Roulette', false);
    await renderScreen(<Squad />);
    expect(screen.queryByLabelText(/^Squad roulette, /)).toBeNull();
    expect(screen.getByLabelText(/^Add from contacts, /)).toBeTruthy();
  });
});
