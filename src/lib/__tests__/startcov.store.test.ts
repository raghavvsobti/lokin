/* START-Store coverage: settings defaults, migrations, validation, corrupt storage, the registry, ids, clock and money text. */
import { setLocale } from '../../../test/mocks';
import { deepEqual } from '../deep';
import { newId } from '../id';
import { touch, create, type BaseRecord } from '../record';

type SettingsMod = typeof import('../settings');
type Loaded = SettingsMod & { as: typeof import('@react-native-async-storage/async-storage').default; storage: typeof import('../storage').storage; registry: typeof import('../registry').registry };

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
  const registry = (require('../registry') as { registry: Loaded['registry'] }).registry;
  await settle();
  return { ...mod, as, storage, registry };
}

const v1 = (o: object) => JSON.stringify({ version: 1, state: o });
const inRelease = (fn: () => void) => {
  const dev = (global as { __DEV__?: boolean }).__DEV__;
  (global as { __DEV__?: boolean }).__DEV__ = false;
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  try { fn(); } finally { (global as { __DEV__?: boolean }).__DEV__ = dev; warn.mockRestore(); }
};

describe('Settings store', () => {
  it('START-Store-01 a fresh install has no name, no lock, not onboarded and no demo', async () => {
    const { useSettings } = await load();
    expect(useSettings.getState()).toMatchObject({ name: '', appLock: false, onboarded: false, demo: false, mode: 'none' });
  });

  it('START-Store-02 a v1 state with 12 hour quiet strings becomes minutes', async () => {
    const { useSettings } = await load(v1({ name: 'Sam', email: '', signedIn: false, quietFrom: '10:00 pm', quietTo: '6:00 am', appLock: false }));
    expect(useSettings.getState()).toMatchObject({ quietFromMin: 1320, quietToMin: 360 });
  });

  it('START-Store-03 a v1 state that was signed in becomes onboarded', async () => {
    const { useSettings } = await load(v1({ name: 'Sam', email: 'a@b.c', signedIn: true, quietFrom: '10:00 pm', quietTo: '6:00 am', appLock: false }));
    expect(useSettings.getState()).toMatchObject({ onboarded: true, mode: 'local' });
    const { useSettings: signedOut } = await load(v1({ name: 'Sam', email: 'a@b.c', signedIn: false, quietFrom: '10:00 pm', quietTo: '6:00 am', appLock: false }));
    expect(signedOut.getState().onboarded).toBe(false);
  });

  it('START-Store-04 the untouched sample name Raghhav with no email is cleared and demo stays off', async () => {
    const { useSettings } = await load(v1({ name: 'Raghhav', email: '', signedIn: false, quietFrom: '10:00 pm', quietTo: '6:00 am', appLock: true }));
    expect(useSettings.getState()).toMatchObject({ name: '', demo: false });
    const { useSettings: real } = await load(v1({ name: 'Raghhav', email: 'raghhav@x.in', signedIn: true, quietFrom: '10:00 pm', quietTo: '6:00 am', appLock: true }));
    expect(real.getState().name).toBe('Raghhav');
  });

  it('START-Store-05 a name of 41 characters is rejected', async () => {
    const { setSettings, useSettings } = await load();
    setSettings({ name: 'x'.repeat(40) });
    expect(() => setSettings({ name: 'x'.repeat(41) })).toThrow('SETTINGS_INVALID');
    inRelease(() => setSettings({ name: 'y'.repeat(41) }));
    expect(useSettings.getState().name).toBe('x'.repeat(40));
  });

  it('START-Store-06 quiet minutes above 1439 are rejected', async () => {
    const { setSettings, useSettings } = await load();
    expect(() => setSettings({ quietFromMin: 1500 })).toThrow('SETTINGS_INVALID');
    inRelease(() => setSettings({ quietFromMin: 1500 }));
    expect(useSettings.getState().quietFromMin).toBe(1320);
    setSettings({ quietFromMin: 1439 });
    expect(useSettings.getState().quietFromMin).toBe(1439);
  });

  it('START-Store-07 invalid JSON starts the store empty and keeps the raw text under a .corrupt. key', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { useSettings, as, storage, registry } = await load('{not json');
    await storage.flush();
    expect(useSettings.getState()).toMatchObject({ name: '', mode: 'none', onboarded: false });
    const keys = await as.getAllKeys();
    const copy = keys.find((k) => k.startsWith('lokin.settings.corrupt.'));
    expect(copy).toBeDefined();
    expect(await as.getItem(copy as string)).toBe('{not json');
    // The registry health stands in for the spec's `lastError` (Settings reads it to warn the person).
    expect(registry.healthOf('settings')).toBe('recovered');
    jest.restoreAllMocks();
  });
});

describe('Registry', () => {
  it('START-Store-10 every feature store exports empty() and the registry resets each one to it', () => {
    const fs = require('fs') as { readdirSync(p: string): string[]; existsSync(p: string): boolean };
    const path = require('path') as { join(...p: string[]): string };
    const root = path.join(__dirname, '..', '..', 'features');
    const dirs = fs.readdirSync(root).filter((d) => fs.existsSync(path.join(root, d, 'store.ts'))).sort();
    expect(dirs.length).toBeGreaterThan(20);
    jest.resetModules();
    const mods: Record<string, { empty?: () => unknown }> = {};
    for (const d of dirs) mods[d] = require(`../../features/${d}/store`) as { empty?: () => unknown };
    require('../settings');
    const reg = (require('../registry') as typeof import('../registry')).registry;
    for (const d of dirs) {
      expect({ d, hasEmpty: typeof mods[d].empty === 'function' }).toEqual({ d, hasEmpty: true });
      expect({ d, registered: reg.has(d) }).toEqual({ d, registered: true });
    }
    for (const e of reg.list()) {
      e.applySeed(1);
      e.reset();
      expect({ name: e.name, empty: e.isEmpty() }).toEqual({ name: e.name, empty: true });
    }
    const first = dirs[0];
    expect(deepEqual(mods[first].empty?.(), mods[first].empty?.())).toBe(true);
  });
});

describe('Ids and records', () => {
  it('START-Store-11 ten thousand ids are unique version 4 UUIDs', () => {
    const ids = Array.from({ length: 10_000 }, () => newId());
    expect(new Set(ids).size).toBe(10_000);
    expect(ids.every((i) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(i))).toBe(true);
  });

  it('START-Store-15 touch moves updatedAt to now and keeps createdAt', () => {
    const rec = create<BaseRecord & { title: string }>({ title: 'a' }, 1000);
    const next = touch(rec, { title: 'b' }, 5000);
    expect(next.updatedAt).toBe(5000);
    expect(next.createdAt).toBe(1000);
    expect(next.title).toBe('b');
    expect(next.id).toBe(rec.id);
  });
});

describe('Locale text', () => {
  it('START-Store-12 1320 reads 10:00 pm in en-US and 22:00 in de-DE with the system clock', () => {
    const { formatTime } = require('../format') as typeof import('../format');
    setLocale({ languageTag: 'en-US', regionCode: 'US', currencyCode: 'USD', uses24hourClock: false });
    expect(formatTime(1320, 'system')).toBe('10:00 pm');
    setLocale({ languageTag: 'de-DE', regionCode: 'DE', currencyCode: 'EUR', uses24hourClock: true });
    expect(formatTime(1320, 'system')).toBe('22:00');
  });

  it('START-Store-13 2450 INR in en-IN is ₹2,450 and 2450 USD in en-US is $2,450', () => {
    const { formatMoney } = require('../format') as typeof import('../format');
    setLocale({ languageTag: 'en-IN', regionCode: 'IN', currencyCode: 'INR' });
    expect(formatMoney({ minor: 245000, currency: 'INR' })).toBe('₹2,450');
    setLocale({ languageTag: 'en-US', regionCode: 'US', currencyCode: 'USD' });
    expect(formatMoney({ minor: 245000, currency: 'USD' })).toBe('$2,450');
  });
});
