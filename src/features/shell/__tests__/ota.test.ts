import { Linking } from 'react-native';

import { asAndroid } from '../../../../test/mocks';
import { applyUpdate, checkForUpdate, useUpdate } from '../ota';

jest.mock('expo-updates', () => ({
  isEnabled: true,
  checkForUpdateAsync: jest.fn(async () => ({ isAvailable: false })),
  fetchUpdateAsync: jest.fn(async () => ({ isNew: false })),
  reloadAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: { gitSha: 'abc1234' } } } }));

const Updates = jest.requireMock('expo-updates') as {
  isEnabled: boolean;
  checkForUpdateAsync: jest.Mock;
  fetchUpdateAsync: jest.Mock;
  reloadAsync: jest.Mock;
};
const Constants = jest.requireMock('expo-constants') as { default: { expoConfig: { extra: { gitSha: string | null } } } };

const releases = (tags: string[]) => tags.map((tag_name) => ({ tag_name, html_url: `https://github.com/r/${tag_name}` }));

beforeEach(() => {
  useUpdate.setState({ status: 'idle', apkUrl: null });
  Updates.isEnabled = true;
  Updates.checkForUpdateAsync.mockReset().mockResolvedValue({ isAvailable: false });
  Updates.fetchUpdateAsync.mockReset().mockResolvedValue({ isNew: false });
  Updates.reloadAsync.mockReset().mockResolvedValue(undefined);
  Constants.default.expoConfig.extra.gitSha = 'abc1234';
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

  it('OTA-05 the current build\'s own apk release is not offered as an update', async () => {
    asAndroid();
    global.fetch = jest.fn(async () => ({ ok: true, json: async () => releases(['apk-abc1234']) })) as unknown as typeof fetch;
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

  it('OTA-07 without a stamped gitSha (a dev build), the apk check is skipped', async () => {
    asAndroid();
    Constants.default.expoConfig.extra.gitSha = null;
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
