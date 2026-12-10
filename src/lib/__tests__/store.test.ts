import type { StoreSpec } from '../store';

type D = { items: { id: string; v: number }[]; n: number; scheduled: string[]; fresh: string };
type A = { bump: () => void };
type Loaded = {
  persisted: (name: never, spec: StoreSpec<D, A>) => import('zustand').UseBoundStore<import('zustand').StoreApi<D & A>> & {
    persist: { hasHydrated(): boolean; rehydrate(): Promise<void> | void };
  };
  registry: typeof import('../registry').registry;
  storage: typeof import('../storage').storage;
  as: typeof import('@react-native-async-storage/async-storage').default;
};

const emptyD = (): D => ({ items: [], n: 0, scheduled: [], fresh: 'new' });
const spec = (over: Partial<StoreSpec<D, A>> = {}): StoreSpec<D, A> => ({
  version: 2,
  empty: emptyD,
  seed: () => ({ items: [{ id: 's', v: 1 }], n: 5, scheduled: [], fresh: 'seed' }),
  actions: (set) => ({ bump: () => set((d) => ({ n: d.n + 1 })) }),
  ...over,
});

async function load(saved?: string): Promise<Loaded> {
  jest.resetModules();
  const as = (require('@react-native-async-storage/async-storage') as { default: Loaded['as'] }).default;
  await as.clear();
  if (saved !== undefined) await as.setItem('lokin.zen', saved);
  const store = require('../store') as { persisted: Loaded['persisted'] };
  return {
    persisted: store.persisted,
    registry: (require('../registry') as { registry: Loaded['registry'] }).registry,
    storage: (require('../storage') as { storage: Loaded['storage'] }).storage,
    as,
  };
}

const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
  await new Promise<void>((r) => setImmediate(() => r()));
};

describe('persisted', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('FOUND-Store-01 a missing key hydrates to empty()', async () => {
    const { persisted } = await load();
    const use = persisted('zen' as never, spec());
    await settle();
    const { bump: _b, ...data } = use.getState();
    expect(data).toEqual(emptyD());
    expect(use.persist.hasHydrated()).toBe(true);
  });

  it('FOUND-Store-02 a saved v2 state missing a key gets the empty() value and saved keys win', async () => {
    const { persisted } = await load(JSON.stringify({ state: { items: [{ id: 'a', v: 9 }], n: 7 }, version: 2 }));
    const use = persisted('zen' as never, spec());
    await settle();
    expect(use.getState().fresh).toBe('new');
    expect(use.getState().n).toBe(7);
    expect(use.getState().items).toEqual([{ id: 'a', v: 9 }]);
  });

  it('FOUND-Store-03 a saved v1 state is migrated and the v1 string is backed up', async () => {
    const v1 = JSON.stringify({ state: { items: [{ id: 'a', v: 1 }], n: 1 }, version: 1 });
    const { persisted, storage, as: AsyncStorage } = await load(v1);
    const use = persisted('zen' as never, spec({ migrations: { 2: (old) => ({ ...old, n: 100 }) } }));
    await settle();
    expect(use.getState().n).toBe(100);
    await storage.flush();
    expect(await AsyncStorage.getItem('lokin.zen.bak')).toBe(v1);
    expect(JSON.parse((await AsyncStorage.getItem('lokin.zen')) ?? '{}').version).toBe(2);
  });

  it('FOUND-Store-04 a throwing migration leaves the store read-only on the old data', async () => {
    const { persisted, registry, storage, as: AsyncStorage } = await load(JSON.stringify({ state: { items: [], n: 4 }, version: 1 }));
    const use = persisted('zen' as never, spec({ migrations: { 2: () => { throw new Error('boom secret'); } } }));
    await settle();
    expect(registry.get('zen' as never)?.health()).toBe('readonly');
    expect(use.getState().n).toBe(4);
    const before = await AsyncStorage.getItem('lokin.zen');
    use.getState().bump();
    await storage.flush();
    expect(await AsyncStorage.getItem('lokin.zen')).toBe(before);
    const logged = (console.error as jest.Mock).mock.calls.flat().join(' ');
    expect(logged).toContain('MIGRATE_FAIL');
    expect(logged).not.toContain('secret');
  });

  it('FOUND-Store-05 a newer saved version loads read-only', async () => {
    const { persisted, registry } = await load(JSON.stringify({ state: emptyD(), version: 9 }));
    const use = persisted('zen' as never, spec());
    await settle();
    expect(registry.get('zen' as never)?.health()).toBe('readonly');
    expect(use.getState().n).toBe(0);
  });

  it('FOUND-Store-06 corrupt JSON is set aside and the store starts empty', async () => {
    const { persisted, registry, storage, as: AsyncStorage } = await load('{not json');
    const use = persisted('zen' as never, spec());
    await settle();
    await storage.flush();
    const keys = await AsyncStorage.getAllKeys();
    const corrupt = keys.find((k) => k.startsWith('lokin.zen.corrupt.'));
    expect(corrupt).toBeDefined();
    expect(await AsyncStorage.getItem(corrupt as string)).toBe('{not json');
    expect(registry.get('zen' as never)?.health()).toBe('recovered');
    expect(use.getState().n).toBe(0);
  });

  it('FOUND-Store-07 snapshot skips local keys and restore keeps them', async () => {
    const { persisted, registry } = await load();
    const use = persisted('zen' as never, spec({ local: ['scheduled'] }));
    await settle();
    use.setState({ scheduled: ['x'], n: 3 });
    const entry = registry.get('zen' as never);
    expect(entry?.snapshot()).toEqual({ items: [], n: 3, fresh: 'new' });
    entry?.restore({ items: [{ id: 'z', v: 1 }], n: 8, scheduled: ['other'], fresh: 'r' });
    expect(use.getState().scheduled).toEqual(['x']);
    expect(use.getState().n).toBe(8);
  });

  it('FOUND-Store-08 dropSeed removes unchanged seed rows only', async () => {
    await load();
    const { dropSeedStep } = require('../store') as typeof import('../store');
    const v1Seed = (): D => ({ items: [{ id: 'a', v: 1 }, { id: 'b', v: 2 }], n: 5, scheduled: [], fresh: 'seed' });
    const step = dropSeedStep(v1Seed, emptyD);
    const out = step(
      { items: [{ id: 'a', v: 1 }, { id: 'b', v: 99 }, { id: 'u', v: 3 }], n: 5, scheduled: [], fresh: 'mine' },
      { now: 0, dropSeed: (l, s) => l.filter((r) => !s.some((x) => x.id === r.id && JSON.stringify(x) === JSON.stringify(r))) },
    ) as D;
    expect(out.items).toEqual([{ id: 'b', v: 99 }, { id: 'u', v: 3 }]);
    expect(out.n).toBe(0);
    expect(out.fresh).toBe('mine');
  });

  it('FOUND-Store-09 a spec version that differs from store-versions.json throws naming the store', async () => {
    const { persisted } = await load();
    expect(() => persisted('zen' as never, spec({ version: 3 }))).toThrow(/zen/);
  });

  it('FOUND-Store-10 no action function reaches the persisted JSON', async () => {
    const { persisted, storage, as: AsyncStorage } = await load();
    const use = persisted('zen' as never, spec());
    await settle();
    use.getState().bump();
    await storage.flush();
    const raw = (await AsyncStorage.getItem('lokin.zen')) ?? '';
    expect(raw).not.toContain('bump');
    expect(JSON.parse(raw)).toEqual({ state: { items: [], n: 1, scheduled: [], fresh: 'new' }, version: 2 });
  });

  it('FOUND-Store-03 the v1 backup is on disk before the migrated data is written', async () => {
    const v1 = JSON.stringify({ state: { items: [], n: 1 }, version: 1 });
    const { persisted, as: AsyncStorage } = await load(v1);
    persisted('zen' as never, spec({ migrations: { 2: (old) => ({ ...old, n: 100 }) } }));
    await settle();
    // No flush: the backup must not sit in the 300 ms debounce while the migrated state can land first.
    expect(await AsyncStorage.getItem('lokin.zen.bak')).toBe(v1);
  });

  it('FOUND-Store-06 the corrupt copy is on disk before the original key is removed', async () => {
    const { persisted, as: AsyncStorage } = await load('{not json');
    persisted('zen' as never, spec());
    await settle();
    const keys = await AsyncStorage.getAllKeys();
    const corrupt = keys.find((k) => k.startsWith('lokin.zen.corrupt.'));
    expect(corrupt).toBeDefined();
    expect(await AsyncStorage.getItem(corrupt as string)).toBe('{not json');
  });

  it('FOUND-Store-11 a write before hydration never replaces the saved data', async () => {
    const saved = JSON.stringify({ state: { items: [{ id: 'mine', v: 1 }], n: 7 }, version: 2 });
    const { persisted, storage, as: AsyncStorage } = await load(saved);
    const use = persisted('zen' as never, spec());
    use.getState().bump(); // a launch listener writing before the saved state is read
    await settle();
    expect(use.getState().items).toEqual([{ id: 'mine', v: 1 }]);
    expect(use.getState().n).toBe(7);
    await storage.flush();
    expect(JSON.parse((await AsyncStorage.getItem('lokin.zen')) ?? '{}').state.items).toEqual([{ id: 'mine', v: 1 }]);
  });

  it('FOUND-Store-12 the registry entry reports changes to subscribers', async () => {
    const { persisted, registry } = await load();
    const use = persisted('zen' as never, spec());
    await settle();
    const seen = jest.fn();
    const off = registry.get('zen' as never)?.subscribe(seen);
    use.getState().bump();
    off?.();
    use.getState().bump();
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('FOUND-Store-13 store, storage and time load without settings (no import cycle)', () => {
    jest.resetModules();
    jest.doMock('../settings', () => {
      throw new Error('settings was imported');
    });
    try {
      expect(() => require('../store')).not.toThrow();
      expect(() => require('../time')).not.toThrow();
    } finally {
      jest.dontMock('../settings');
    }
  });

  it('a store registered twice throws in dev', async () => {
    const { persisted } = await load();
    persisted('zen' as never, spec());
    expect(() => persisted('zen' as never, spec())).toThrow(/twice/);
  });

});
