import { Linking } from 'react-native';

import { asAndroid } from '../../../../test/mocks';
import { applyUpdate, checkForUpdate, useUpdate } from '../ota';

jest.mock('expo-updates', () => ({
  isEnabled: true,
  checkForUpdateAsync: jest.fn(async () => ({ isAvailable: false })),
  fetchUpdateAsync: jest.fn(async () => ({ isNew: false })),
  reloadAsync: jest.fn(async () => undefined),
}));
const INSTALLED = Date.parse('2026-12-18T13:20:00Z');
jest.mock('expo-application', () => ({ getLastUpdateTimeAsync: jest.fn() }));

const Updates = jest.requireMock('expo-updates') as {
  isEnabled: boolean;
  checkForUpdateAsync: jest.Mock;
  fetchUpdateAsync: jest.Mock;
  reloadAsync: jest.Mock;
};
const App = jest.requireMock('expo-application') as { getLastUpdateTimeAsync: jest.Mock };

/** Releases, newest first. A tag is published an hour after the install unless its time is given. */
const releases = (tags: (string | [string, string])[]) => tags.map((t) => {
  const [tag_name, at] = Array.isArray(t) ? t : [t, new Date(INSTALLED + 3_600_000).toISOString()];
  return { tag_name, html_url: `https://github.com/r/${tag_name}`, published_at: at };
});

beforeEach(() => {
  useUpdate.setState({ status: 'idle', apkUrl: null });
  Updates.isEnabled = true;
  Updates.checkForUpdateAsync.mockReset().mockResolvedValue({ isAvailable: false });
  Updates.fetchUpdateAsync.mockReset().mockResolvedValue({ isNew: false });
  Updates.reloadAsync.mockReset().mockResolvedValue(undefined);
  App.getLastUpdateTimeAsync.mockReset().mockResolvedValue(new Date(INSTALLED));
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => releases([]) })) as unknown as typeof fetch;
  jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
});
afterEach(() => { jest.restoreAllMocks(); });

describe('OTA-check for updates', () => {
  it('OTA-01 an OTA update downloads and goes to ota-ready', async () => {
    Updates.checkForUpdateAsync.mockResolvedValue({ isAvailable: true });
    Updates.fetchUpdateAsync.mockResolvedValue({ isNew: true });
    await checkForUpdate();
    expect(useUpdate.getState().status).toBe('ota-ready');
  });

  it('OTA-02 applying an ota-ready update reloads into it', async () => {
    Updates.checkForUpdateAsync.mockResolvedValue({ isAvailable: true });
    Updates.fetchUpdateAsync.mockResolvedValue({ isNew: true });
    await checkForUpdate();
    await applyUpdate();
    expect(Updates.reloadAsync).toHaveBeenCalledTimes(1);
  });

  it('OTA-03 with no OTA and no newer release, settles on up-to-date', async () => {
    asAndroid();
    await checkForUpdate();
    expect(useUpdate.getState().status).toBe('up-to-date');
  });

  it('OTA-04 a newer apk-* release on Android offers a download', async () => {
    asAndroid();
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => releases(['apk-zzzzzzz', 'ota-unrelated']) })) as unknown as typeof fetch;
    await checkForUpdate();
    expect(useUpdate.getState()).toEqual({ status: 'apk-ready', apkUrl: 'https://github.com/r/apk-zzzzzzz' });
  });

  it('OTA-05 the build this phone installed, or an older one, is not offered as an update', async () => {
    asAndroid();
    // Published 5 minutes before the install: the very release that was downloaded and installed.
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => releases([['apk-abc1234', new Date(INSTALLED - 300_000).toISOString()]]) })) as unknown as typeof fetch;
    await checkForUpdate();
    expect(useUpdate.getState().status).toBe('up-to-date');
  });

  it('OTA-06 applying an apk-ready update opens the release page', async () => {
    asAndroid();
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => releases(['apk-zzzzzzz']) })) as unknown as typeof fetch;
    await checkForUpdate();
    await applyUpdate();
    expect(Linking.openURL).toHaveBeenCalledWith('https://github.com/r/apk-zzzzzzz');
  });

  it('OTA-07 without an install time (a dev build), the apk check is skipped', async () => {
    asAndroid();
    App.getLastUpdateTimeAsync.mockRejectedValue(new Error('no native module'));
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => releases(['apk-zzzzzzz']) })) as unknown as typeof fetch;
    await checkForUpdate();
    expect(useUpdate.getState().status).toBe('up-to-date');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('OTA-08 a failed releases lookup reports an error, not a false up-to-date', async () => {
    asAndroid();
    global.fetch = jest.fn(async () => ({ ok: false, json: async () => [] })) as unknown as typeof fetch;
    await checkForUpdate();
    expect(useUpdate.getState().status).toBe('error');
  });

  it('OTA-09 iOS never checks for an apk release', async () => {
    await checkForUpdate();
    expect(useUpdate.getState().status).toBe('up-to-date');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
