// The launch read of the phone, with Android's side faked: what it does to the switches.
import { registry } from '@/lib/registry';
import { useSettings } from '@/lib/settings';

const mockT = { status: jest.fn(() => ({ callLog: true, sms: true, listener: true })), setOptions: jest.fn(), setRoster: jest.fn(), readCalls: jest.fn(async () => []), readSms: jest.fn(async () => []), drain: jest.fn(() => '[]'), skips: jest.fn(() => []) };
jest.mock('../../../../modules/betterish-talk/src', () => ({ get BetterishTalk() { return mockT; } }));
jest.mock('../contacts', () => ({ contactNamesFor: async () => ({}) }));
jest.mock('react-native', () => { const rn = jest.requireActual('react-native'); rn.Platform.OS = 'android'; return rn; });

import { useSquad } from '../store';
import { syncTalk } from '../talk';

const auto = [{ id: 'c', personId: 'p', at: 1, source: 'auto', createdAt: 1, updatedAt: 1, deletedAt: null }] as never;

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
  useSettings.setState({ onboarded: true, demo: false });
});

it('SQUAD-Track-24 the first launch after the fix brings the switches back, with no tap', async () => {
  useSquad.setState({ calls: auto, track: undefined });
  await syncTalk();
  expect(useSquad.getState().track).toMatchObject({ calls: true, apps: true, texts: true });
  useSquad.getState().setTrack({ calls: false });
  await syncTalk();
  expect(useSquad.getState().track?.calls).toBe(false);
});

it('SQUAD-Track-25 after an erase, calls that come back with the account never turn it on', async () => {
  useSettings.setState({ onboarded: false });
  await syncTalk();
  useSettings.setState({ onboarded: true });
  useSquad.setState({ calls: auto });
  await syncTalk();
  expect(useSquad.getState().track).toMatchObject({ calls: false, apps: false, texts: false });
});
