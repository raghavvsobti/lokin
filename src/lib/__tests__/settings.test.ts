import { setLocale } from '../../../test/mocks';

type SettingsMod = typeof import('../settings');
type Loaded = SettingsMod & { as: typeof import('@react-native-async-storage/async-storage').default; storage: typeof import('../storage').storage };

const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
  await new Promise<void>((r) => setImmediate(() => r()));
};

async function load(saved?: string): Promise<Loaded> {
  jest.resetModules();
  const as = (require('@react-native-async-storage/async-storage') as { default: Loaded['as'] }).default;
  await as.clear();
  if (saved !== undefined) await as.setItem('lokin.settings', saved);
  const mod = require('../settings') as SettingsMod;
  const storage = (require('../storage') as { storage: Loaded['storage'] }).storage;
  await settle();
  return { ...mod, as, storage };
}

const v1 = (o: object) => JSON.stringify({ version: 1, state: o });

describe('settings', () => {
  it('FOUND-Settings-01 a fresh install has the documented defaults', async () => {
    const { useSettings } = await load();
    const s = useSettings.getState();
    expect(s).toMatchObject({ name: '', mode: 'none', onboarded: false, demo: false, appLock: false, quietFromMin: 1320, quietToMin: 360, travelTime: true });
  });

  it('FOUND-Settings-02 v1 settings migrate to v2', async () => {
    const { useSettings } = await load(v1({ name: 'Raghhav', email: '', signedIn: true, quietFrom: '10:00 pm', quietTo: '6:00 am', appLock: true }));
    expect(useSettings.getState()).toMatchObject({ name: '', mode: 'local', onboarded: true, quietFromMin: 1320, quietToMin: 360, appLock: true });
  });

  it('FOUND-Settings-03 an unreadable v1 quiet time falls back without throwing', async () => {
    const { useSettings } = await load(v1({ name: 'Sam', email: 'a@b.c', signedIn: false, quietFrom: 'garbage', quietTo: '6:00 am', appLock: false }));
    expect(useSettings.getState()).toMatchObject({ name: 'Sam', mode: 'none', quietFromMin: 1320, quietToMin: 360 });
  });

  it('FOUND-Settings-04 setSettings trims the name and keeps emoji whole', async () => {
    const { setSettings, useSettings } = await load();
    setSettings({ name: '  Sam \u{1F642}  ' });
    expect(useSettings.getState().name).toBe('Sam \u{1F642}');
  });

  it('FOUND-Settings-05 invalid input leaves the state unchanged in release', async () => {
    const { setSettings, useSettings } = await load();
    const before = { ...useSettings.getState() };
    const dev = (global as { __DEV__?: boolean }).__DEV__;
    (global as { __DEV__?: boolean }).__DEV__ = false;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      setSettings({ name: '   ' });
      setSettings({ quietFromMin: 1440 });
      setSettings({ currency: 'rupee' });
      expect(warn).toHaveBeenCalledTimes(3);
      expect(warn.mock.calls[0][0]).toContain('SETTINGS_INVALID');
    } finally {
      (global as { __DEV__?: boolean }).__DEV__ = dev;
      warn.mockRestore();
    }
    expect(useSettings.getState()).toEqual(before);
  });

  it('invalid input throws in dev', async () => {
    const { setSettings } = await load();
    expect(() => setSettings({ quietToMin: -1 })).toThrow('SETTINGS_INVALID');
  });

  it('FOUND-Settings-06 isSignedIn follows mode', async () => {
    const { isSignedIn, empty } = await load();
    expect([isSignedIn({ ...empty(), mode: 'none' }), isSignedIn({ ...empty(), mode: 'local' }), isSignedIn({ ...empty(), mode: 'google' })]).toEqual([false, true, true]);
  });

  it('FOUND-Settings-07 an en-IN device resolves to INR, km, Monday first', async () => {
    const { localePrefs, empty } = await load();
    setLocale({ languageTag: 'en-IN', regionCode: 'IN', currencyCode: 'INR', uses24hourClock: false, firstWeekday: 2 });
    expect(localePrefs(empty())).toMatchObject({ currency: 'INR', hour12: true, distanceUnit: 'km', weekStart: 0, region: 'IN' });
  });

  it('FOUND-Settings-08 a currency override beats the device, and en-US reads miles', async () => {
    const { localePrefs, empty } = await load();
    setLocale({ languageTag: 'en-US', regionCode: 'US', currencyCode: 'USD' });
    expect(localePrefs({ ...empty(), currency: 'EUR', distanceUnit: 'system' })).toMatchObject({ currency: 'EUR', distanceUnit: 'mi' });
  });

  it('FOUND-Settings-09 the snapshot leaves out device-only keys', async () => {
    const { registry } = require('../registry') as typeof import('../registry');
    await load();
    const snap = registry.get('settings' as never)?.snapshot() as Record<string, unknown>;
    for (const k of ['demo', 'appLock', 'onboarding']) expect(snap).not.toHaveProperty(k);
    expect(snap).toHaveProperty('name');
  });

  it('the old signedIn, email and quiet strings keep working for screens', async () => {
    const { useSettings } = await load();
    useSettings.getState().set({ name: 'Sam', email: 'sam@x.y', signedIn: true });
    expect(useSettings.getState()).toMatchObject({ mode: 'local', onboarded: true, signedIn: true, email: 'sam@x.y', quietFrom: '10:00 pm', quietTo: '6:00 am' });
    useSettings.getState().set({ quietFrom: '11:30 pm' });
    expect(useSettings.getState().quietFromMin).toBe(1410);
    expect(useSettings.getState().quietFrom).toBe('11:30 pm');
    useSettings.getState().set({ signedIn: false });
    expect(useSettings.getState().mode).toBe('none');
    expect(useSettings.getState().signedIn).toBe(false);
  });

  it('FOUND-Settings-07 format.ts and settings.ts share one localePrefs', async () => {
    const { localePrefs } = await load();
    expect((require('../format') as typeof import('../format')).localePrefs).toBe(localePrefs);
  });

  it('FOUND-Settings-08 a region override changes the locale, currency and decimal mark', async () => {
    const { localePrefs, empty } = await load();
    setLocale({ languageTag: 'en-IN', regionCode: 'IN', currencyCode: 'INR' });
    expect(localePrefs({ ...empty(), region: 'DE' })).toMatchObject({ locale: 'en-DE', region: 'DE', currency: 'EUR', decimal: ',' });
  });
});

describe('webLayout', () => {
  it('defaults to bento, and old saved data without it reads as bento', async () => {
    const { useSettings } = await load(JSON.stringify({ version: 2, state: { name: 'Sam', mode: 'local', onboarded: true } }));
    expect(useSettings.getState().webLayout).toBe('bento');
  });

  it('keeps classic across a reload', async () => {
    const a = await load(JSON.stringify({ version: 2, state: { webLayout: 'classic' } }));
    expect(a.useSettings.getState().webLayout).toBe('classic');
  });
});
