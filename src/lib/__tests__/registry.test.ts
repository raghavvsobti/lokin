import type { StoreSpec } from '../store';

type D = { items: string[]; n: number };
type A = { add: (s: string) => void };
const spec = (seedItems: string[] = ['x']): StoreSpec<D, A> => ({
  version: 2,
  empty: () => ({ items: [], n: 0 }),
  seed: () => ({ items: seedItems, n: 1 }),
  actions: (set) => ({ add: (s) => set((d) => ({ items: [...d.items, s] })) }),
});

async function load() {
  jest.resetModules();
  const as = (require('@react-native-async-storage/async-storage') as { default: { clear(): Promise<void> } }).default;
  await as.clear();
  const { persisted } = require('../store') as { persisted: (n: never, s: StoreSpec<D, A>) => import('zustand').UseBoundStore<import('zustand').StoreApi<D & A>> };
  const { registry } = require('../registry') as typeof import('../registry');
  return { persisted, registry };
}

describe('registry', () => {
  it('FOUND-Registry-01 lists each registered store once', async () => {
    const { persisted, registry } = await load();
    persisted('zen' as never, spec());
    persisted('water' as never, spec());
    expect(registry.list().map((e) => e.name).sort()).toEqual(['water', 'zen']);
    expect(registry.get('zen' as never)?.version).toBe(2);
    expect(registry.get('zen' as never)?.hasSeed).toBe(true);
  });

  it('FOUND-Registry-05 hasUserData is true after a change and false after resetAll', async () => {
    const { persisted, registry } = await load();
    const use = persisted('zen' as never, spec());
    expect(registry.hasUserData()).toBe(false);
    use.getState().add('a');
    expect(registry.hasUserData()).toBe(true);
    registry.resetAll();
    expect(registry.hasUserData()).toBe(false);
  });

  it('FOUND-Registry-05 a name alone is not user data', async () => {
    const { registry } = await load();
    const { setSettings } = require('../settings') as typeof import('../settings');
    setSettings({ name: 'Sam' });
    expect(registry.hasUserData()).toBe(false);
    setSettings({ appearance: 'dark' });
    expect(registry.hasUserData()).toBe(true);
  });

  it('FOUND-Registry-06 opening a place for the first time is not user data, so sample data stays on offer', async () => {
    const { registry } = await load();
    const { useDiscover } = require('@/features/discover/store') as typeof import('@/features/discover/store');
    useDiscover.getState().markOpened('Settings');
    expect(useDiscover.getState().first).toHaveProperty('Settings');
    expect(registry.hasUserData()).toBe(false);
  });

  it('seedAll fills every store with a seed and snapshotAll reads them', async () => {
    const { persisted, registry } = await load();
    persisted('zen' as never, spec(['s1']));
    registry.seedAll(1);
    expect(registry.snapshotAll().zen).toEqual({ items: ['s1'], n: 1 });
    expect(registry.get('zen' as never)?.isEmpty()).toBe(false);
  });

  it('FOUND-Registry-06 whenHydrated gives up at the cap', async () => {
    jest.useFakeTimers();
    try {
      const { registry } = await load();
      registry.register({
        name: 'slow' as never, version: 2, sync: 'records', hasSeed: false,
        hydrated: () => false, whenHydrated: () => new Promise<void>(() => undefined),
        isEmpty: () => true, reset: () => undefined, applySeed: () => undefined,
        snapshot: () => ({}), restore: () => undefined, mediaRefs: () => [], health: () => 'ok', subscribe: () => () => undefined,
      });
      let out: string | null = null;
      void registry.whenHydrated(undefined, 2000).then((r) => { out = r; });
      await jest.advanceTimersByTimeAsync(1999);
      expect(out).toBeNull();
      await jest.advanceTimersByTimeAsync(2);
      expect(out).toBe('timeout');
    } finally {
      jest.useRealTimers();
    }
  });

  it('whenHydrated resolves ok once stores have hydrated', async () => {
    const { persisted, registry } = await load();
    persisted('zen' as never, spec());
    await expect(registry.whenHydrated(['zen' as never], 2000)).resolves.toBe('ok');
  });
});
