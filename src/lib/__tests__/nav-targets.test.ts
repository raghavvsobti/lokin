import fs from 'node:fs';
import nodePath from 'node:path';

import { FEATURES } from '@/features/discover/catalog';
import { QUICK } from '@/features/search/screens';
import { SHARE_TARGETS } from '@/features/share/ShareIn';
import { TOUR } from '@/features/shell/tour';
import { isRoute, path, resolveAddress, ROUTES, TAB_ALIASES, TAB_ROOTS } from '../routes';

const SRC = nodePath.resolve(__dirname, '../..');
const APP = nodePath.join(SRC, 'app');
const screenFiles = new Set(fs.readdirSync(APP).filter((f) => f.endsWith('.tsx') && !f.startsWith('_') && !f.startsWith('+')).map((f) => f.replace(/\.tsx$/, '')));

/** True when a screen name opens a real file in src/app. */
function opens(name: string): boolean {
  const p = path(name);
  const file = p === '/' ? 'index' : p.slice(1);
  return screenFiles.has(file);
}

/** Source files under `dir`, tests left out. A name with a .ts or .tsx ending is a file, anything else a folder. */
function walk(dir: string): string[] {
  return fs.readdirSync(dir).flatMap((name) => {
    const full = nodePath.join(dir, name);
    if (/\.tsx?$/.test(name)) return /\.test\.tsx?$/.test(name) ? [] : [full];
    if (name === '__tests__' || name.includes('.')) return [];
    return walk(full);
  });
}

/** Capitalized words in quotes, e.g. 'Person' in `to: open ? 'Person' : 'People'`. */
const names = (expr: string) => [...expr.matchAll(/['"`]([A-Z][A-Za-z]+)['"`]/g)].map((m) => m[1]!);

/** Strings in source that are not screens, by file and word (a flight route, not a link). */
const NOT_LINKS = new Set(['features/vault/legacy.ts:BOM', 'features/vault/legacy.ts:DEL', 'features/vault/store.ts:BOM', 'features/vault/store.ts:DEL']);

/** Every screen name the code hands to go(), back(), path(), a `to` prop or field, or a header's back. */
function targets(): { where: string; name: string }[] {
  const out: { where: string; name: string }[] = [];
  for (const file of walk(SRC)) {
    const rel = file.slice(SRC.length + 1);
    const text = fs.readFileSync(file, 'utf8');
    const lines = text.split('\n');
    lines.forEach((line, i) => {
      const where = `${rel}:${i + 1}`;
      const add = (n: string) => { if (!NOT_LINKS.has(`${rel}:${n}`)) out.push({ where, name: n }); };
      for (const m of line.matchAll(/\b(?:go|goTabRoot|back|goBack|path|listFallback)\(\s*['"]([A-Za-z]+)['"]/g)) add(m[1]!);
      for (const m of line.matchAll(/\b(?:to|root)\s*:\s*([^,;}]+)/g)) names(m[1]!).forEach(add);
      for (const m of line.matchAll(/\bto=(?:["']([A-Za-z]+)["']|\{([^}]*)\})/g)) (m[1] ? [m[1]] : names(m[2]!)).forEach(add);
      for (const m of line.matchAll(/\bopen\(\s*['"]([A-Z][A-Za-z]+)['"]/g)) add(m[1]!);
    });
  }
  return out;
}

describe('every link names a screen that exists', () => {
  it('NAV-Targets-01 every go(), to and back target in src opens a route file', () => {
    const all = targets();
    expect(all.length).toBeGreaterThan(200);
    const broken = all.filter((t) => !opens(t.name)).map((t) => `${t.where} -> ${t.name}`);
    expect(broken).toEqual([]);
  });

  it('NAV-Targets-02 the registries (More, search, tour, share) open real screens', () => {
    const ids = [...FEATURES.map((f) => f.id), ...QUICK.map((q) => q.to), ...TOUR.flatMap((s) => names(JSON.stringify(s)).filter((n) => isRoute(n))), ...SHARE_TARGETS.map((t) => t.route)];
    expect(ids.filter((n) => !opens(n))).toEqual([]);
  });

  it('NAV-Targets-03 every ROUTES name and tab alias opens a file, and every screen file is a ROUTE', () => {
    for (const n of [...ROUTES, ...Object.keys(TAB_ROOTS), ...Object.keys(TAB_ALIASES)]) expect([n, opens(n)]).toEqual([n, true]);
    const reachable = new Set([...ROUTES, ...Object.keys(TAB_ROOTS)].map((n) => path(n)));
    expect([...screenFiles].map((f) => (f === 'index' ? '/' : `/${f}`)).filter((p) => !reachable.has(p) && !Object.values(TAB_ROOTS).includes(p as never))).toEqual([]);
  });

  it('NAV-Targets-04 the tab names people see resolve like the canvas names', () => {
    expect(path('Squad')).toBe('/squad');
    expect(path('People')).toBe('/squad');
    expect(path('Today')).toBe('/');
    expect(isRoute('Squad')).toBe(true);
  });

  it('NAV-Targets-05 a web address in the wrong case or by canvas name finds its screen', () => {
    expect(resolveAddress('/People')).toBe('/squad');
    expect(resolveAddress('/Squad')).toBe('/squad');
    expect(resolveAddress('/person')).toBe('/Person');
    expect(resolveAddress('/GLOW/')).toBe('/glow');
    expect(resolveAddress('/NoSuchPage')).toBeNull();
    expect(resolveAddress('/')).toBeNull();
  });
});
