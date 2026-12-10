import type { StoreSpec } from '../store';

type D = { items: string[] };
type A = { add: (s: string) => void };
const spec: StoreSpec<D, A> = {
  version: 2,
  empty: () => ({ items: [] }),
  seed: (now) => ({ items: [`seed@${now}`] }),
  actions: (set) => ({ add: (s) => set((d) => ({ items: [...d.items, s] })) }),
};
type Store = import('zustand').UseBoundStore<import('zustand').StoreApi<D & A>>;

async function load() {
  jest.resetModules();
  const as = (require('@react-native-async-storage/async-storage') as { default: { clear(): Promise<void> } }).default;
  await as.clear();
  const { persisted } = require('../store') as { persisted: (n: never, s: StoreSpec<D, A>) => Store };
  const habits = persisted('habits' as never, spec);
  const notes = persisted('notes' as never, spec);
  const { registry } = require('../registry') as typeof import('../registry');
  const demo = require('../demo') as typeof import('../demo');
  const { setSettings, useSettings } = require('../settings') as typeof import('../settings');
  await registry.whenHydrated();
  return { habits, notes, registry, setSettings, useSettings, ...demo };
}

describe('demo', () => {
  afterEach(() => { delete process.env.EXPO_PUBLIC_DEMO; });

  it('FOUND-Demo-01 turns every seed on with demo and local mode', async () => {
    const { habits, notes, useSettings, applyDemo } = await load();
    expect(applyDemo(true, 123)).toEqual({ ok: true });
    expect(habits.getState().items).toEqual(['seed@123']);
    expect(notes.getState().items).toEqual(['seed@123']);
    expect(useSettings.getState()).toMatchObject({ demo: true, mode: 'local', onboarded: true, demoLoadedAt: 123 });
  });

  it('FOUND-Demo-02 refuses when the user already has data', async () => {
    const { habits, useSettings, applyDemo } = await load();
    habits.getState().add('mine');
    expect(applyDemo(true)).toEqual({ ok: false, reason: 'has-data' });
    expect(habits.getState().items).toEqual(['mine']);
    expect(useSettings.getState().demo).toBe(false);
  });

  it('FOUND-Demo-03 turning demo off empties every store and keeps the name', async () => {
    const { habits, notes, registry, setSettings, useSettings, applyDemo } = await load();
    setSettings({ name: 'Sam' });
    applyDemo(true);
    notes.getState().add('added during demo');
    await applyDemo(false);
    expect(habits.getState().items).toEqual([]);
    expect(notes.getState().items).toEqual([]);
    expect(registry.hasUserData()).toBe(false);
    expect(useSettings.getState()).toMatchObject({ demo: false, name: 'Sam' });
  });

  it('FOUND-Demo-04 with demo on the engine schedules nothing and reports demo', async () => {
    const { applyDemo } = await load();
    const { registerPlanner, reconcile } = require('../notify') as typeof import('../notify');
    const { scheduled } = require('../../../test/mocks') as typeof import('../../../test/mocks');
    registerPlanner('demo-test', [], (_snap, at) => [
      { key: 'task:t:1', kind: 'task', ownerId: 't', when: { type: 'once', at: at + 3_600_000 }, title: 'Call', body: 'Now', to: 'Tasks' },
    ]);
    expect((await reconcile()).scheduled).toBe(1);
    expect(applyDemo(true)).toEqual({ ok: true });
    const res = await reconcile();
    expect(res.problems).toContain('demo');
    expect(scheduled()).toHaveLength(0);
  });

  it('FOUND-Demo-05 a demo build starts in demo on first launch only', async () => {
    process.env.EXPO_PUBLIC_DEMO = '1';
    const { habits, useSettings, bootDemo, demoFromBuild } = await load();
    expect(demoFromBuild()).toBe(true);
    const r = await bootDemo();
    expect(r).toEqual({ ok: true });
    expect(useSettings.getState().demo).toBe(true);
    expect(habits.getState().items).toHaveLength(1);
    await expect(bootDemo()).resolves.toBeNull();
  });

  it('a normal build never starts demo by itself', async () => {
    const { bootDemo, useSettings } = await load();
    await expect(bootDemo()).resolves.toBeNull();
    expect(useSettings.getState().demo).toBe(false);
  });
});
