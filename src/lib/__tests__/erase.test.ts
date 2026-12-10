import { files, scheduled, secureKeys } from '../../../test/mocks';
import type { StoreSpec } from '../store';

type D = { items: string[] };
type A = { add: (s: string) => void };
const spec: StoreSpec<D, A> = {
  version: 2,
  empty: () => ({ items: [] }),
  seed: () => ({ items: ['seed'] }),
  actions: (set) => ({ add: (s) => set((d) => ({ items: [...d.items, s] })) }),
};

type Store = import('zustand').UseBoundStore<import('zustand').StoreApi<D & A>>;

async function load() {
  jest.resetModules();
  const as = (require('@react-native-async-storage/async-storage') as { default: { clear(): Promise<void>; getAllKeys(): Promise<string[]>; getItem(k: string): Promise<string | null> } }).default;
  await as.clear();
  const { persisted } = require('../store') as { persisted: (n: never, s: StoreSpec<D, A>) => Store };
  const habits = persisted('habits' as never, spec);
  const water = persisted('water' as never, spec);
  const { registry } = require('../registry') as typeof import('../registry');
  const { storage } = require('../storage') as typeof import('../storage');
  const erase = require('../erase') as typeof import('../erase');
  const { setSettings, useSettings } = require('../settings') as typeof import('../settings');
  await registry.whenHydrated();
  return { habits, water, registry, storage, as, setSettings, useSettings, ...erase };
}

describe('eraseThisPhone', () => {
  it('FOUND-Erase-01 clears stores, pings, files, secure keys and every lokin key', async () => {
    const { habits, water, registry, storage, as, eraseThisPhone, setSettings } = await load();
    habits.getState().add('a');
    water.getState().add('b');
    setSettings({ name: 'Sam', mode: 'local', onboarded: true });
    await storage.flush();
    await (require('expo-secure-store') as typeof import('expo-secure-store')).setItemAsync('lokin.recovery-phrase', 'one two');
    expect(secureKeys()).toContain('lokin.recovery-phrase');
    const Notifications = require('expo-notifications') as typeof import('expo-notifications');
    for (const title of ['a', 'b', 'c']) {
      await Notifications.scheduleNotificationAsync({ identifier: `lokin:${title}`, content: { title }, trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 600 } });
    }
    const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    for (const name of ['one.jpg', 'two.jpg']) {
      const f = new File(Paths.document, 'media', 'wardrobe', name);
      f.create({ intermediates: true });
      f.write(new Uint8Array(10));
    }
    expect(scheduled()).toHaveLength(3);
    const media = () => Object.keys(files()).filter((k) => k.includes('/media/'));
    expect(media()).toHaveLength(2);

    const report = await eraseThisPhone();

    expect(registry.list().every((e) => e.isEmpty())).toBe(true);
    expect(scheduled()).toHaveLength(0);
    expect(media()).toHaveLength(0);
    expect(secureKeys()).toEqual([]);
    expect((await as.getAllKeys()).filter((k) => k.startsWith('lokin.'))).toEqual([]);
    expect(report).toMatchObject({ notifications: 3, files: 2 });
    expect(report.stores).toBe(registry.list().length);
  });

  it('FOUND-Erase-04 cancels notifications scheduled outside the engine too', async () => {
    const { eraseThisPhone } = await load();
    const { scheduleDaily } = require('../notify') as typeof import('../notify');
    await scheduleDaily('medicine', 'Time for it', 'Take it', '9:00 pm', 'Medicine');
    expect(scheduled()).toHaveLength(1);
    const report = await eraseThisPhone();
    expect(scheduled()).toHaveLength(0);
    expect(report.notifications).toBe(1);
  });

  it('FOUND-Erase-05 a store left read-only by a failed migration saves again after the erase', async () => {
    jest.resetModules();
    const as = (require('@react-native-async-storage/async-storage') as { default: { clear(): Promise<void>; setItem(k: string, v: string): Promise<void>; getItem(k: string): Promise<string | null> } }).default;
    await as.clear();
    await as.setItem('lokin.habits', JSON.stringify({ state: { items: ['old'] }, version: 1 }));
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { persisted } = require('../store') as { persisted: (n: never, s: StoreSpec<D, A>) => Store };
    const habits = persisted('habits' as never, { ...spec, migrations: { 2: () => { throw new Error('boom'); } } });
    const { registry } = require('../registry') as typeof import('../registry');
    const { storage } = require('../storage') as typeof import('../storage');
    const { eraseThisPhone } = require('../erase') as typeof import('../erase');
    await registry.whenHydrated();
    expect(registry.get('habits' as never)?.health()).toBe('readonly');
    await eraseThisPhone();
    expect(registry.get('habits' as never)?.health()).toBe('ok');
    habits.getState().add('new');
    await storage.flush();
    expect(JSON.parse((await as.getItem('lokin.habits')) ?? '{}').state).toEqual({ items: ['new'] });
  });

  it('FOUND-Erase-02 a change after the erase never brings old data back', async () => {
    const { habits, storage, as, eraseThisPhone } = await load();
    habits.getState().add('old');
    await storage.flush();
    await eraseThisPhone();
    habits.getState().add('new');
    await storage.flush();
    expect(JSON.parse((await as.getItem('lokin.habits')) ?? '{}').state).toEqual({ items: ['new'] });
  });

  it('FOUND-Erase-03 keepIdentity keeps the name and onboarding but not demo or data', async () => {
    const { habits, registry, useSettings, setSettings, eraseThisPhone } = await load();
    setSettings({ name: 'Sam', mode: 'local', onboarded: true, demo: true });
    habits.getState().add('a');
    await eraseThisPhone({ keepIdentity: true });
    expect(useSettings.getState()).toMatchObject({ name: 'Sam', onboarded: true, mode: 'local', demo: false });
    expect(habits.getState().items).toEqual([]);
    expect(registry.hasUserData()).toBe(false);
  });
});
