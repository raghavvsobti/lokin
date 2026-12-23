// What you switch on stays on: written to the phone, read back after a restart, and never sent to the account.
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useCalendar } from '@/features/calendar/store';
import { useToday } from '@/features/today/store';
import { registry } from '@/lib/registry';
import { storage } from '@/lib/storage';

import { lostTrack, useSquad } from '../store';

// Spelled out here, not taken from `empty()`: a key missing there is the bug this file watches for.
const BLANK = { people: [], calls: [], track: undefined, texts: undefined, suggest: undefined, suggestSkips: undefined, contactSkips: undefined, exactNoteSeen: undefined };

/** Close the app and open it again: memory is gone, only the disk is left. */
async function relaunch(store: { setState: (s: never) => void; persist: { rehydrate: () => unknown } }, key: string, blank: object) {
  await storage.flush();
  const disk = await AsyncStorage.getItem(key);
  store.setState(blank as never);
  await storage.flush();
  await AsyncStorage.setItem(key, disk!);
  await store.persist.rehydrate();
}

beforeEach(async () => {
  await registry.whenHydrated();
  registry.resetAll();
});

it('SQUAD-Track-20 the call and text switches survive a restart', async () => {
  useSquad.getState().setTrack({ calls: true, apps: true, texts: true, suggest: true });
  await relaunch(useSquad, 'lokin.squad', BLANK);
  expect(useSquad.getState().track).toEqual({ calls: true, apps: true, texts: true, suggest: true });
});

it('SQUAD-Track-21 contacts skipped, suggestions refused and where the reading stopped survive too', async () => {
  useSquad.getState().skipContact('c1');
  useSquad.getState().skipSuggest('rohit');
  useSquad.getState().seeExactNote();
  useSquad.getState().addAuto({ calls: [], texts: [], suggestions: [], callsSync: 123 } as never);
  await relaunch(useSquad, 'lokin.squad', BLANK);
  const s = useSquad.getState();
  expect(s.contactSkips).toEqual(['c1']);
  expect(s.suggestSkips).toEqual(['rohit']);
  expect(s.exactNoteSeen).toBe(true);
  expect(s.track?.callsSync).toBe(123);
});

it('SQUAD-Track-22 none of it goes to the account, and a sync from there leaves it alone', () => {
  useSquad.getState().setTrack({ calls: true });
  const snap = registry.get('squad')!.snapshot() as Record<string, unknown>;
  for (const k of ['track', 'texts', 'suggest', 'suggestSkips', 'contactSkips', 'exactNoteSeen']) expect(snap).not.toHaveProperty(k);
  registry.get('squad')!.restore({ people: [], calls: [], ghost: true, span: '1 hour' });
  expect(useSquad.getState().track?.calls).toBe(true);
});

describe('SQUAD-Track-23 switches an old build forgot come back on their own', () => {
  const all = { callLog: true, sms: true, listener: true };
  const auto = [{ source: 'auto' }] as never;
  it('what Android still allows is switched on again', () => {
    expect(lostTrack({ track: undefined, calls: auto }, all)).toEqual({ calls: true, texts: true, apps: true });
    expect(lostTrack({ track: undefined, calls: auto }, { ...all, sms: false })).toEqual({ calls: true, texts: false, apps: true });
  });
  it('a switch turned off by hand stays off', () => {
    expect(lostTrack({ track: { calls: false, apps: false, texts: false, suggest: false }, calls: auto }, all)).toBeNull();
  });
  it('a fresh or erased phone, and one that allows nothing, is left alone', () => {
    expect(lostTrack({ track: undefined, calls: [] }, all)).toBeNull();
    expect(lostTrack({ track: undefined, calls: [{ source: 'manual' }] as never }, all)).toBeNull();
    expect(lostTrack({ track: undefined, calls: auto }, { callLog: false, sms: false, listener: false })).toBeNull();
  });
});

it('hidden holidays and today\'s celebration survive a restart', async () => {
  useCalendar.setState({ hideHolidays: ['india'] as never });
  await relaunch(useCalendar, 'lokin.calendar', { hideHolidays: undefined });
  expect(useCalendar.getState().hideHolidays).toEqual(['india']);
  useToday.getState().markBurst('2026-12-10');
  await relaunch(useToday, 'lokin.today', { burstDay: undefined });
  expect(useToday.getState().burstDay).toBe('2026-12-10');
});
