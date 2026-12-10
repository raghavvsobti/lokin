/* Registry tests over every feature store (F1 tests Registry-02 to 04) and the v1 to v2 seed drop (D6, D39). */
import { deepEqual, isPlain } from '../deep';
import { isPositional } from '../legacy-seeds';

type Fs = { readdirSync(p: string): string[]; existsSync(p: string): boolean; readFileSync(p: string, enc: 'utf8'): string };
type StoreModule = { empty: () => unknown; seed: (now: number) => unknown };

const fs = require('fs') as Fs;
const path = require('path') as { join(...p: string[]): string };
const FEATURES = path.join(__dirname, '..', '..', 'features');
const dirs = fs.readdirSync(FEATURES).filter((d) => fs.existsSync(path.join(FEATURES, d, 'store.ts'))).sort();
const ARTBOARD_NAMES = ['Raghhav', 'Asha', 'Kabir', 'Rohan', 'Mira', 'Nani', 'Davidoff', 'Kut Kings'];

type Loaded = { mods: Record<string, StoreModule>; registry: typeof import('../registry').registry };

function loadAll(): Loaded {
  jest.resetModules();
  const mods: Record<string, StoreModule> = {};
  for (const d of dirs) mods[d] = require(`../../features/${d}/store`) as StoreModule;
  require('../settings');
  return { mods, registry: (require('../registry') as typeof import('../registry')).registry };
}

/** Walk any JSON-like value and call `visit` on every leaf and array. */
function walk(v: unknown, visit: (leaf: unknown, isArray: boolean) => void): void {
  if (Array.isArray(v)) {
    visit(v, true);
    v.forEach((x) => walk(x, visit));
  } else if (isPlain(v)) Object.values(v).forEach((x) => walk(x, visit));
  else visit(v, false);
}

describe('every feature store', () => {
  it('FOUND-Registry-02 registers once, has a seed and is at version 2 or more (feature stores and settings)', () => {
    const { registry } = loadAll();
    const names = registry.list().map((e) => e.name as string);
    expect(new Set(names).size).toBe(names.length);
    for (const d of dirs) expect(names).toContain(d);
    expect(names).toContain('settings');
    for (const e of registry.list().filter((x) => dirs.includes(x.name as string))) {
      expect(e.hasSeed).toBe(true);
      expect(e.version).toBeGreaterThanOrEqual(2);
    }
  });

  it('FOUND-Registry-03 empty() is pure, seed differs from empty and reset() makes the store empty', () => {
    const { mods, registry } = loadAll();
    for (const d of dirs) {
      expect({ d, same: deepEqual(mods[d].empty(), mods[d].empty()) }).toEqual({ d, same: true });
      expect({ d, differs: !deepEqual(mods[d].seed(Date.now()), mods[d].empty()) }).toEqual({ d, differs: true });
      const e = registry.get(d as never);
      e?.applySeed(Date.now());
      expect({ d, empty: e?.isEmpty() }).toEqual({ d, empty: false });
      e?.reset();
      expect({ d, empty: e?.isEmpty() }).toEqual({ d, empty: true });
    }
  });

  it('FOUND-Registry-04 empty() holds no arrays with rows, no artboard names and no dated sample values', () => {
    const { mods } = loadAll();
    const clock = Date.now();
    for (const d of dirs) {
      walk(mods[d].empty(), (leaf, isArray) => {
        if (isArray) expect({ d, rows: (leaf as unknown[]).length }).toEqual({ d, rows: 0 });
        else if (typeof leaf === 'string') {
          expect({ d, name: ARTBOARD_NAMES.some((n) => leaf.includes(n)) }).toEqual({ d, name: false });
          expect({ d, day: /^\d{4}-\d{2}-\d{2}/.test(leaf) }).toEqual({ d, day: false });
        } else if (typeof leaf === 'number') expect({ d, before: leaf > 1e11 && leaf < clock }).toEqual({ d, before: false });
      });
    }
  });
});

describe('v1 to v2 migration', () => {
  /** Keys a store's v1 seed gets from the clock at the moment it is built, so they cannot match a later build. */
  const CLOCK_KEYS: Record<string, string[]> = { account: ['syncedAt', 'exportTestedAt'], squad: ['share'], habits: ['settledThrough'], recap: ['firstRunAt'] /* device-only (`local`), not in snapshot */ };

  // The sample data the first APK (apk-141bb7b) saved, captured from that code at a fixed clock.
  // Stores born after it (kids) never had v1 data on a phone, so they have no fixture.
  const fixture = (d: string): Record<string, unknown> | null => {
    const f = path.join(__dirname, '..', '..', '..', 'test', 'fixtures', 'v1-seeds', `${d}.json`);
    return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as Record<string, unknown>) : null;
  };
  for (const d of dirs.filter((x) => fixture(x))) {
    it(`FOUND-Store-08 ${d}: an untouched v1 seed is dropped and a user row is kept`, async () => {
      jest.resetModules();
      const as = (require('@react-native-async-storage/async-storage') as { default: { clear(): Promise<void>; setItem(k: string, v: string): Promise<void> } }).default;
      await as.clear();
      const v1 = fixture(d) as Record<string, unknown>;
      const keep = Object.keys(v1).find((k) => Array.isArray(v1[k]) && (v1[k] as unknown[]).length > 0 && isPlain((v1[k] as unknown[])[0]));
      const userRow = keep ? { ...((v1[keep] as Record<string, unknown>[])[0]), id: 'user-row', title: 'mine', name: 'mine', word: 'mine', docName: 'mine' } : null;
      const saved = keep && userRow ? { ...v1, [keep]: [...(v1[keep] as unknown[]), userRow] } : v1;
      await as.setItem(`lokin.${d}`, JSON.stringify({ state: saved, version: 1 }));
      jest.resetModules();
      const as2 = (require('@react-native-async-storage/async-storage') as { default: { setItem(k: string, v: string): Promise<void> } }).default;
      await as2.setItem(`lokin.${d}`, JSON.stringify({ state: saved, version: 1 }));
      require('../settings');
      require(`../../features/${d}/store`);
      const registry = (require('../registry') as typeof import('../registry')).registry;
      await registry.whenHydrated([d as never], 1000);
      const data = registry.get(d as never)?.snapshot() as Record<string, unknown>;
      const empty = (require(`../../features/${d}/store`) as StoreModule).empty() as Record<string, unknown>;
      for (const k of Object.keys(empty)) {
        if (CLOCK_KEYS[d]?.includes(k)) continue;
        if (k === keep) {
          const rows = data[k] as { id?: string }[];
          if (isPositional(d, k)) {
            // One slot per weekday: a user edit keeps every slot, the user's slot included.
            expect(rows.length).toBeGreaterThan(1);
            expect(rows.some((r) => r.id === 'user-row')).toBe(true);
          } else {
            expect({ k, rows: rows.length }).toEqual({ k, rows: 1 });
            expect(rows[0].id).toBe('user-row');
          }
        } else expect({ k, v: data[k] }).toEqual({ k, v: empty[k] });
      }
    });
  }
});
