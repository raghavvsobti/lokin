/* PLATFORM-Privacy-* rows (docs/specs/PLATFORM.md S9). Each test runs the real export, erase and notify code. */
import fs from 'node:fs';
import path from 'node:path';

import { files, scheduled, secureKeys } from '../../../test/mocks';

jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => undefined), isAvailableAsync: async () => true }));

const root = path.resolve(__dirname, '../../..');
const appJson = () => (JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8')) as { expo: { android: Record<string, unknown>; plugins: unknown[] } }).expo;

type Loaded = {
  registry: typeof import('../registry').registry;
  storage: typeof import('../storage').storage;
  erase: typeof import('../erase');
  settings: typeof import('../settings');
};

async function loadAll(): Promise<Loaded> {
  jest.resetModules();
  const as = (require('@react-native-async-storage/async-storage') as { default: { clear(): Promise<void> } }).default;
  await as.clear();
  require('../../features');
  const registry = (require('../registry') as typeof import('../registry')).registry;
  await registry.whenHydrated(undefined, 5000);
  return { registry, storage: (require('../storage') as typeof import('../storage')).storage, erase: require('../erase') as typeof import('../erase'), settings: require('../settings') as typeof import('../settings') };
}

describe('PLATFORM privacy', () => {
  it('PLATFORM-Privacy-02 the JSON export has one key per store, a schema per store and none of the device-only fields', async () => {
    const { registry, settings } = await loadAll();
    registry.seedAll(1_800_000_000_000);
    settings.setSettings({ appLock: true, lockAfterSec: 300, hidePreviews: true, lastExportAt: 5 });
    const { buildExport } = require('../../features/shell/export') as typeof import('../../features/shell/export');
    const parsed = JSON.parse(JSON.stringify(buildExport(1000))) as { manifest: { schema: Record<string, number> }; data: Record<string, Record<string, unknown>> };
    const names = registry.list().map((e) => e.name).sort();
    expect(Object.keys(parsed.data).sort()).toEqual(names);
    expect(Object.keys(parsed.manifest.schema).sort()).toEqual(names);
    expect(names.length).toBeGreaterThan(30);
    for (const e of registry.list()) expect(parsed.manifest.schema[e.name]).toBe(e.version);
    for (const key of ['demo', 'demoLoadedAt', 'appLock', 'lockAfterSec', 'hidePreviews', 'onboarding', 'lastExportAt']) expect(parsed.data.settings).not.toHaveProperty(key);
    expect(parsed.data.habits).not.toHaveProperty('settledThrough');
    expect(parsed.data.recap).not.toHaveProperty('firstRunAt');
  });

  it('PLATFORM-Privacy-08 eraseThisPhone empties every store, cancels notifications, deletes media and secure keys and later changes do not restore old data', async () => {
    const { registry, storage, erase, settings } = await loadAll();
    registry.seedAll(1_800_000_000_000);
    settings.setSettings({ name: 'Sam', mode: 'local', onboarded: true });
    await storage.flush();
    await (require('expo-secure-store') as typeof import('expo-secure-store')).setItemAsync('lokin.recovery-phrase', 'one two');
    const Notifications = require('expo-notifications') as typeof import('expo-notifications');
    for (const id of ['a', 'b']) {
      await Notifications.scheduleNotificationAsync({ identifier: `lokin:${id}`, content: { title: id }, trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 600 } });
    }
    const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const f = new File(Paths.document, 'media', 'wardrobe', 'one.jpg');
    f.create({ intermediates: true });
    f.write(new Uint8Array(10));
    expect(registry.hasUserData()).toBe(true);
    expect(registry.list().length).toBeGreaterThan(30);

    await erase.eraseThisPhone();

    expect(registry.list().every((e) => e.isEmpty())).toBe(true);
    expect(scheduled()).toHaveLength(0);
    expect(Object.keys(files()).filter((k) => k.includes('/media/'))).toEqual([]);
    expect(secureKeys()).toEqual([]);
    expect(await storage.keys('lokin.')).toEqual([]);
    // A change after the wipe writes only the new state.
    (require('../../features/water/store') as typeof import('../../features/water/store')).useWater.setState({ goal: 1234 } as never);
    await storage.flush();
    const habits = JSON.parse((await storage.get('lokin.habits')) ?? '{"state":{"habits":[]}}') as { state: { habits: unknown[] } };
    expect(habits.state.habits).toEqual([]);
  });

  it('PLATFORM-Privacy-09 after an erase the name is empty, not Raghhav', async () => {
    const { erase, settings } = await loadAll();
    settings.setSettings({ name: 'Sam', mode: 'local', onboarded: true });
    await erase.eraseThisPhone();
    expect(settings.useSettings.getState().name).toBe('');
    expect(JSON.stringify(settings.useSettings.getState())).not.toContain('Raghhav');
  });

  it('PLATFORM-Privacy-14 app.json asks for no READ_MEDIA permission and no permission without a shipped feature', () => {
    const perms = appJson().android.permissions as string[];
    expect(perms.filter((p) => p.startsWith('READ_MEDIA') || p.includes('EXTERNAL_STORAGE'))).toEqual([]);
    const shipped = new Set([
      'ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION', 'CAMERA', 'FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_MEDIA_PLAYBACK',
      'POST_NOTIFICATIONS', 'RECEIVE_BOOT_COMPLETED', 'RECORD_AUDIO', 'SCHEDULE_EXACT_ALARM', 'USE_BIOMETRIC', 'VIBRATE',
      // Recharge reads steps and sleep from Health Connect, read only (13 Dec).
      'android.permission.health.READ_STEPS', 'android.permission.health.READ_SLEEP',
      // Alarms ring on the minute on Android 14+, where SCHEDULE_EXACT_ALARM is off by default (15 Dec).
      'USE_EXACT_ALARM',
      // The system "run in the background" dialog, so battery saver does not hold pings back (15 Dec).
      'REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
    ]);
    expect(perms.filter((p) => !shipped.has(p))).toEqual([]);
    expect(new Set(perms).size).toBe(perms.length);
  });

  it('PLATFORM-Privacy-15 the Android block turns Auto Backup off and does not allow cleartext traffic', () => {
    const android = appJson().android;
    expect(android.allowBackup).toBe(false);
    expect(android.usesCleartextTraffic).not.toBe(true);
    expect(JSON.stringify(appJson().plugins)).not.toMatch(/usesCleartextTraffic.{0,8}true/);
  });

  it('PLATFORM-Privacy-16 a medicine ping shows no medicine name on the lock screen and has private visibility', () => {
    const { toTriggers } = require('../notify') as typeof import('../notify');
    const r = {
      key: 'medicine:m:1', kind: 'medicine' as const, ownerId: 'm', when: { type: 'daily' as const, min: 480 }, title: 'Metformin 500', body: 'With food',
      publicTitle: 'Time for your reminder', to: 'Medicine',
    };
    const out = toTriggers([r], { at: Date.UTC(2027, 0, 15, 7), tz: 'UTC', deviceTz: 'UTC', quiet: { on: false, from: 1320, to: 360 }, briefOn: false, exact: true, showOnLock: false });
    const content = out[0].content as { title: string; body: string; data: { visibility: string } };
    expect(JSON.stringify([content.title, content.body])).not.toMatch(/Metformin|food/);
    expect(content.data.visibility).toBe('private');
  });
});
