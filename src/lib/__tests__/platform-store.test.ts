/* PLATFORM-Store-* rows (docs/specs/PLATFORM.md S1). Each test runs the real src/lib modules. */
import { files } from '../../../test/mocks';
import { isPlain } from '../deep';
import type { StoreSpec } from '../store';

type D = { items: { id: string; v: number }[]; n: number; scheduled: string[]; fresh: string };
type A = { bump: () => void };
type Loaded = {
  persisted: (name: never, spec: StoreSpec<D, A>) => import('zustand').UseBoundStore<import('zustand').StoreApi<D & A>>;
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

describe('PLATFORM store contract', () => {
  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('PLATFORM-Store-01 with empty storage every registered store hydrates to empty with no person, dated row or count', async () => {
    jest.resetModules();
    const as = (require('@react-native-async-storage/async-storage') as { default: Loaded['as'] }).default;
    await as.clear();
    require('../../features');
    const { registry } = require('../registry') as { registry: Loaded['registry'] };
    await registry.whenHydrated(undefined, 5000);
    const list = registry.list();
    expect(list.length).toBeGreaterThan(30);
    const names = ['Raghhav', 'Asha', 'Kabir', 'Rohan', 'Mira', 'Nani', 'Davidoff', 'Kut Kings'];
    const bad: string[] = [];
    const walk = (store: string, v: unknown, path: string): void => {
      if (Array.isArray(v)) {
        if (v.length > 0) bad.push(`${store}${path} has ${v.length} rows`);
      } else if (isPlain(v)) Object.entries(v).forEach(([k, x]) => walk(store, x, `${path}.${k}`));
      else if (typeof v === 'string' && (names.some((n) => v.includes(n)) || /^\d{4}-\d{2}-\d{2}/.test(v))) bad.push(`${store}${path}=${v}`);
    };
    for (const e of list) {
      expect({ name: e.name, empty: e.isEmpty() }).toEqual({ name: e.name, empty: true });
      walk(e.name, e.snapshot(), '');
    }
    expect(bad).toEqual([]);
  });

  it('PLATFORM-Store-04 turning demo off wipes every store, clears demo and leaves the media dir empty', async () => {
    jest.resetModules();
    const as = (require('@react-native-async-storage/async-storage') as { default: Loaded['as'] }).default;
    await as.clear();
    const { persisted } = require('../store') as { persisted: Loaded['persisted'] };
    const habits = persisted('habits' as never, spec());
    const notes = persisted('notes' as never, spec());
    const { registry } = require('../registry') as { registry: Loaded['registry'] };
    const { applyDemo } = require('../demo') as typeof import('../demo');
    const { useSettings } = require('../settings') as typeof import('../settings');
    await registry.whenHydrated();
    applyDemo(true, 1000);
    expect(habits.getState().n).toBe(5);
    notes.getState().bump();
    const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    const f = new File(Paths.document, 'media', 'wardrobe', 'sample.jpg');
    f.create({ intermediates: true });
    f.write(new Uint8Array(4));
    expect(Object.keys(files()).some((k) => k.includes('/media/'))).toBe(true);
    await applyDemo(false);
    for (const s of [habits, notes]) {
      const { bump: _b, ...data } = s.getState();
      expect(data).toEqual(emptyD());
    }
    expect(useSettings.getState().demo).toBe(false);
    expect(Object.keys(files()).filter((k) => k.includes('/media/'))).toEqual([]);
  });

  it('PLATFORM-Store-08 pings saved by an old build keep their switch and gain the default for a new kind', async () => {
    jest.resetModules();
    const as = (require('@react-native-async-storage/async-storage') as { default: Loaded['as'] }).default;
    await as.clear();
    await as.setItem('lokin.pings', JSON.stringify({ state: { on: { manifest: false } }, version: 2 }));
    const { usePings } = require('../notify/pings') as typeof import('../notify/pings');
    const { KINDS } = require('../notify/kinds') as typeof import('../notify/kinds');
    await settle();
    const on = usePings.getState().on;
    expect(on.manifest).toBe(false);
    expect(on.reading).toBe(KINDS.reading.defaultOn);
    expect(KINDS.manifest.defaultOn).toBe(true);
  });

  it('PLATFORM-Store-09 a saved v1 state is migrated to v2 and the v1 string is kept under .bak', async () => {
    const v1 = JSON.stringify({ state: { items: [{ id: 'a', v: 1 }], n: 1 }, version: 1 });
    const { persisted, storage, as } = await load(v1);
    const use = persisted('zen' as never, spec({ migrations: { 2: (old) => ({ ...old, n: 100 }) } }));
    await settle();
    expect(use.getState().n).toBe(100);
    await storage.flush();
    expect(JSON.parse((await as.getItem('lokin.zen')) ?? '{}').version).toBe(2);
    expect(await as.getItem('lokin.zen.bak')).toBe(v1);
  });

  it('PLATFORM-Store-10 a migration that throws leaves the store read-only on the backup and writes nothing', async () => {
    const saved = JSON.stringify({ state: { items: [], n: 4 }, version: 1 });
    const { persisted, registry, storage, as } = await load(saved);
    const use = persisted('zen' as never, spec({ migrations: { 2: () => { throw new Error('boom'); } } }));
    await settle();
    expect(registry.get('zen' as never)?.health()).toBe('readonly');
    expect(use.getState().n).toBe(4);
    use.getState().bump();
    await storage.flush();
    expect(await as.getItem('lokin.zen')).toBe(saved);
    expect(await as.getItem('lokin.zen.bak')).toBe(saved);
    expect((console.error as jest.Mock).mock.calls.flat().join(' ')).toContain('MIGRATE_FAIL');
  });

  it('PLATFORM-Store-11 a saved version newer than the code loads read-only and is never overwritten', async () => {
    const saved = JSON.stringify({ state: { ...emptyD(), n: 9 }, version: 9 });
    const { persisted, registry, storage, as } = await load(saved);
    const use = persisted('zen' as never, spec());
    await settle();
    expect(registry.get('zen' as never)?.health()).toBe('readonly');
    use.getState().bump();
    await storage.flush();
    expect(await as.getItem('lokin.zen')).toBe(saved);
  });

  it('PLATFORM-Store-12 corrupt JSON is kept under .corrupt, the store starts empty and reports recovered', async () => {
    const { persisted, registry, storage, as } = await load('{not json');
    const use = persisted('zen' as never, spec());
    await settle();
    await storage.flush();
    const corrupt = (await as.getAllKeys()).find((k) => k.startsWith('lokin.zen.corrupt'));
    expect(corrupt).toBeDefined();
    expect(await as.getItem(corrupt as string)).toBe('{not json');
    expect(registry.get('zen' as never)?.health()).toBe('recovered');
    expect(use.getState().n).toBe(0);
    expect(use.getState().items).toEqual([]);
  });

  it('PLATFORM-Store-13 remove() keeps the record with deletedAt and live() hides it', () => {
    const { create, remove, live } = require('../record') as typeof import('../record');
    type R = import('../record').BaseRecord & { t: string };
    const a = create<R>({ t: 'a' }, 100);
    const b = create<R>({ t: 'b' }, 100);
    const list = [a, remove(b, 500)];
    expect(list).toHaveLength(2);
    expect(list[1]).toMatchObject({ id: b.id, deletedAt: 500, updatedAt: 500 });
    expect(live(list).map((r) => r.t)).toEqual(['a']);
  });

  it('PLATFORM-Store-14 a v1 note in the bin gets binnedAt and a null deletedAt', async () => {
    jest.resetModules();
    const fs = require('fs') as { readFileSync(p: string, enc: 'utf8'): string };
    const path = require('path') as { join(...p: string[]): string };
    const v1 = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'test', 'fixtures', 'v1-seeds', 'notes.json'), 'utf8')) as { notes: Record<string, unknown>[] };
    const mine = { ...v1.notes[0], id: 'user-binned', title: 'mine', deletedAt: 7777 };
    const as = (require('@react-native-async-storage/async-storage') as { default: Loaded['as'] }).default;
    await as.clear();
    await as.setItem('lokin.notes', JSON.stringify({ state: { ...v1, notes: [...v1.notes, mine] }, version: 1 }));
    const { useNotes } = require('../../features/notes/store') as typeof import('../../features/notes/store');
    await settle();
    const note = useNotes.getState().notes.find((n) => n.title === 'mine');
    expect(note).toBeDefined();
    expect(note?.binnedAt).toBe(7777);
    expect(note?.deletedAt).toBeNull();
  });

  it('PLATFORM-Store-15 newId() gives 10,000 unique v4 UUIDs', () => {
    const { newId } = require('../id') as typeof import('../id');
    const re = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
    const ids = Array.from({ length: 10_000 }, () => newId());
    expect(ids.every((i) => re.test(i))).toBe(true);
    expect(new Set(ids).size).toBe(10_000);
  });

  it('PLATFORM-Store-16 createdAt stays fixed and updatedAt follows the clock after an edit', () => {
    const { clock } = require('../time') as typeof import('../time');
    const { create, touch } = require('../record') as typeof import('../record');
    type R = import('../record').BaseRecord & { t: string };
    clock.set(1000);
    try {
      const rec = create<R>({ t: 'a' });
      clock.set(2000);
      const edited = touch(rec, { t: 'b' });
      expect(rec).toMatchObject({ createdAt: 1000, updatedAt: 1000 });
      expect(edited).toMatchObject({ t: 'b', createdAt: 1000, updatedAt: 2000 });
    } finally {
      clock.set(null);
    }
  });

  it('PLATFORM-Store-17 snapshot leaves out local fields and restore leaves them as they are', async () => {
    const { persisted, registry } = await load();
    const use = persisted('zen' as never, spec({ local: ['scheduled'] }));
    await settle();
    use.setState({ scheduled: ['x'], n: 3 });
    const entry = registry.get('zen' as never);
    expect(entry?.snapshot()).not.toHaveProperty('scheduled');
    expect(entry?.snapshot()).toMatchObject({ n: 3 });
    entry?.restore({ items: [], n: 8, scheduled: ['other'], fresh: 'r' });
    expect(use.getState().scheduled).toEqual(['x']);
    expect(use.getState().n).toBe(8);
  });

  it('PLATFORM-Store-18 a rejected write reaches the storage error listener once', async () => {
    jest.resetModules();
    jest.useFakeTimers();
    try {
      const AsyncStorage = (require('@react-native-async-storage/async-storage') as { default: Loaded['as'] }).default;
      const { onStorageError, storage } = require('../storage') as typeof import('../storage');
      jest.spyOn(AsyncStorage, 'setItem').mockRejectedValue(new Error('full'));
      const fn = jest.fn();
      const off = onStorageError(fn);
      for (let i = 0; i < 3; i++) await storage.set('lokin.zen', `v${i}`);
      await jest.advanceTimersByTimeAsync(400);
      await storage.set('lokin.zen', 'again');
      await jest.advanceTimersByTimeAsync(400);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn.mock.calls[0][0]).toBe('lokin.zen');
      off();
    } finally {
      jest.useRealTimers();
    }
  });

  it('PLATFORM-Store-19 after resetAll() a later change writes only the new state', async () => {
    const { persisted, registry, storage, as } = await load();
    const use = persisted('zen' as never, spec());
    await settle();
    use.setState({ items: [{ id: 'old', v: 1 }], n: 9 });
    await storage.flush();
    registry.resetAll();
    await storage.flush();
    use.getState().bump();
    await storage.flush();
    const saved = JSON.parse((await as.getItem('lokin.zen')) ?? '{}') as { state: D };
    expect(saved.state.items).toEqual([]);
    expect(saved.state.n).toBe(1);
  });
});
