/* START-Demo coverage over the real feature stores. */
import { deepEqual } from '../deep';

type Fs = { readdirSync(p: string): string[]; existsSync(p: string): boolean };
type StoreModule = { empty: () => unknown; seed: (now: number) => unknown };
const fs = require('fs') as Fs;
const path = require('path') as { join(...p: string[]): string };
const FEATURES = path.join(__dirname, '..', '..', 'features');
const dirs = fs.readdirSync(FEATURES).filter((d) => fs.existsSync(path.join(FEATURES, d, 'store.ts'))).sort();

async function loadAll() {
  jest.resetModules();
  const as = (require('@react-native-async-storage/async-storage') as { default: { clear(): Promise<void> } }).default;
  await as.clear();
  const mods: Record<string, StoreModule> = {};
  for (const d of dirs) mods[d] = require(`../../features/${d}/store`) as StoreModule;
  const settings = require('../settings') as typeof import('../settings');
  const { registry } = require('../registry') as typeof import('../registry');
  const demo = require('../demo') as typeof import('../demo');
  await registry.whenHydrated();
  return { mods, registry, ...settings, ...demo };
}

/**
 * Every key the snapshot holds equals the same key of `data`. Device-only keys stay out of snapshots.
 * Random UUIDs are masked: the habits seed closes its sample days with `newId()` snapshot ids.
 */
const mask = (v: unknown): string => JSON.stringify(v).replace(/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/g, 'uuid');
const holds = (snap: unknown, data: unknown): boolean =>
  Object.entries(snap as Record<string, unknown>).every(([k, v]) => mask(v) === mask((data as Record<string, unknown>)[k]));

const noon = (day: string) => {
  const { atMin } = require('../time') as typeof import('../time');
  return atMin(day, 720);
};

describe('Demo switch over real stores', () => {
  it('START-Demo-01 a fresh install holds every store at its empty()', async () => {
    const { mods, registry, useSettings } = await loadAll();
    expect(useSettings.getState().demo).toBe(false);
    for (const d of dirs) {
      const entry = registry.get(d as never);
      expect({ d, same: holds(entry?.snapshot(), mods[d].empty()) }).toEqual({ d, same: true });
      expect({ d, empty: entry?.isEmpty() }).toEqual({ d, empty: true });
    }
  });

  it('START-Demo-02 every store has empty and seed, and seed differs from empty', async () => {
    const { mods, registry } = await loadAll();
    for (const d of dirs) {
      expect({ d, empty: typeof mods[d].empty, seed: typeof mods[d].seed }).toEqual({ d, empty: 'function', seed: 'function' });
      expect({ d, differs: !deepEqual(mods[d].seed(noon('2026-12-10')), mods[d].empty()), hasSeed: registry.get(d as never)?.hasSeed }).toEqual({ d, differs: true, hasSeed: true });
    }
  });

  it('START-Demo-03 applyDemo(true) on empty stores fills each store with its seed and sets demo', async () => {
    const { mods, registry, useSettings, applyDemo } = await loadAll();
    const at = noon('2026-12-10');
    expect(applyDemo(true, at)).toEqual({ ok: true });
    for (const d of dirs) {
      expect({ d, same: holds(registry.get(d as never)?.snapshot(), mods[d].seed(at)) }).toEqual({ d, same: true });
    }
    expect(useSettings.getState().demo).toBe(true);
  });

  it('START-Demo-04 a store with one user habit makes applyDemo return has-data and change nothing', async () => {
    const { registry, useSettings, applyDemo } = await loadAll();
    const { useHabits } = require('../../features/habits/store') as typeof import('../../features/habits/store');
    useHabits.getState().add({ name: 'Mine', short: 'Mine', time: 480, days: [true, true, true, true, true, true, true], pauseIn: [], counts: true, icon: 'Sun' });
    const before = JSON.stringify(registry.snapshotAll());
    expect(applyDemo(true)).toEqual({ ok: false, reason: 'has-data' });
    expect(JSON.stringify(registry.snapshotAll())).toBe(before);
    expect(useSettings.getState().demo).toBe(false);
  });

  it('START-Demo-05 applyDemo(false) empties every store and keeps who is signed in and the name', async () => {
    const { mods, registry, useSettings, setSettings, applyDemo } = await loadAll();
    setSettings({ name: 'Sam', mode: 'local' });
    expect(applyDemo(true)).toEqual({ ok: true });
    await applyDemo(false);
    for (const d of dirs) {
      expect({ d, same: holds(registry.get(d as never)?.snapshot(), mods[d].empty()) }).toEqual({ d, same: true });
    }
    expect(useSettings.getState()).toMatchObject({ demo: false, mode: 'local', name: 'Sam' });
  });

  it('START-Demo-06 with the clock at 2026-12-10 the squad seed has Rohan\'s birthday on 2026-12-11', async () => {
    await loadAll();
    const { seed } = require('../../features/squad/store') as { seed: (at: number) => { people: { name: string; birthday?: { d: number; m: number } }[] } };
    const rohan = seed(noon('2026-12-10')).people.find((p) => p.name.startsWith('Rohan'));
    expect(rohan?.birthday).toEqual({ d: 11, m: 11 });
  });

  it('START-Demo-07 with the clock at 2027-02-28 the birthday rolls to 2027-03-01', async () => {
    await loadAll();
    const { seed } = require('../../features/squad/store') as { seed: (at: number) => { people: { name: string; birthday?: { d: number; m: number } }[] } };
    const rohan = seed(noon('2027-02-28')).people.find((p) => p.name.startsWith('Rohan'));
    expect(rohan?.birthday).toEqual({ d: 1, m: 2 });
    const leap = seed(noon('2028-02-28')).people.find((p) => p.name.startsWith('Rohan'));
    expect(leap?.birthday).toEqual({ d: 29, m: 1 });
  });

  it('START-Demo-08 the sample alarms are not scheduled while demo is on', async () => {
    const { applyDemo, setSettings } = await loadAll();
    require('../../features/alarms/selectors');
    require('../../features/calendar/selectors');
    require('../../features/water/selectors');
    require('../../features/pending-stats');
    require('../../features/alarms/planners');
    const { useAlarms } = require('../../features/alarms/store') as typeof import('../../features/alarms/store');
    const { reconcile } = require('../notify') as typeof import('../notify');
    const { scheduled } = require('../../../test/mocks') as typeof import('../../../test/mocks');
    expect(applyDemo(true)).toEqual({ ok: true });
    expect(useAlarms.getState().alarms.length).toBeGreaterThan(0);
    const res = await reconcile();
    expect(res.problems).toContain('demo');
    expect(scheduled()).toHaveLength(0);
    // With demo off the same alarms would ring, so the empty schedule above is the demo rule at work.
    setSettings({ demo: false });
    await reconcile();
    expect(scheduled().some((n) => n.identifier.startsWith('lokin:alarm:'))).toBe(true);
  });

  it('START-Demo-14 a build with EXPO_PUBLIC_DEMO=1 turns demo on at first launch with every store seeded', async () => {
    process.env.EXPO_PUBLIC_DEMO = '1';
    try {
      const { mods, registry, useSettings, bootDemo } = await loadAll();
      expect(useSettings.getState().demo).toBe(false);
      expect(await bootDemo()).toEqual({ ok: true });
      expect(useSettings.getState().demo).toBe(true);
      for (const d of dirs) expect({ d, empty: registry.get(d as never)?.isEmpty() }).toEqual({ d, empty: false });
      expect(holds(registry.get('squad' as never)?.snapshot(), mods.squad.seed(useSettings.getState().demoLoadedAt as number))).toBe(true);
    } finally {
      delete process.env.EXPO_PUBLIC_DEMO;
    }
  });
});
