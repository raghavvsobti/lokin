import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect, type Page } from '@playwright/test';

type Stores = Record<string, Record<string, unknown>>;

/** Version of one persisted store, from src/lib/store-versions.json. Stores that file does not list yet are version 1. */
function storeVersion(name: string): number {
  const file = path.resolve(__dirname, '../../src/lib/store-versions.json');
  if (!fs.existsSync(file)) return 1;
  return (JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, number>)[name] ?? 1;
}

/**
 * Write persisted store state before the app boots, at the store's current version so no
 * migration runs. Keys are store names without the `lokin.` prefix.
 */
export async function seed(page: Page, stores: Stores) {
  const entries = Object.entries(stores).map(([name, state]) => ({ name, state, version: storeVersion(name) }));
  await page.addInitScript((list: { name: string; state: Record<string, unknown>; version: number }[]) => {
    for (const e of list) localStorage.setItem(`lokin.${e.name}`, JSON.stringify({ state: e.state, version: e.version }));
  }, entries);
}

/**
 * A user on this phone with the lock off, past onboarding. `signedIn` is the pre F2 flag. It
 * stays until settings derive signed in from `mode` (D25), so the app opens on Today either way.
 */
export const signedIn: Stores = { settings: { mode: 'local', onboarded: true, signedIn: true, appLock: false, name: 'Test', tourSeen: true } };

/** Land debounced saves before a full page navigation, the way backgrounding does on a phone. */
async function flushSaves(page: Page) {
  if (page.url() === 'about:blank') return;
  await page.evaluate(() => (window as unknown as { __betterishFlush?: () => Promise<void> }).__betterishFlush?.()).catch(() => undefined);
}

export const test = base.extend<{ app: Page }>({
  app: async ({ page }, use) => {
    await seed(page, signedIn);
    const goto = page.goto.bind(page);
    const reload = page.reload.bind(page);
    page.goto = async (...args: Parameters<Page['goto']>) => (await flushSaves(page), goto(...args));
    page.reload = async (...args: Parameters<Page['reload']>) => (await flushSaves(page), reload(...args));
    await use(page);
  },
});
export { expect };

/**
 * Wait until a store's saved copy contains `text`. Saves land after a short debounce, and
 * `page.goto` reloads the page, so navigating straight after Save can drop the last write.
 */
export async function saved(page: Page, store: string, text: string) {
  await expect
    .poll(async () => (await page.evaluate((k) => localStorage.getItem(k) ?? '', `lokin.${store}`)).includes(text), { timeout: 10_000 })
    .toBe(true);
}

/**
 * The sample routine plans fewer habits at the weekend. Tests that count the sample's habits run
 * the page's clock on the last weekday, so they mean the same thing on every day of the week.
 */
export async function onWeekday(page: Page) {
  const day = new Date().getDay();
  const back = day === 6 ? 1 : day === 0 ? 2 : 0;
  if (!back) return;
  // Only the date moves. Timers keep running, which the page.clock tools would take over.
  await page.addInitScript((shift: number) => {
    const Real = Date;
    const at = () => Real.now() - shift;
    window.Date = new Proxy(Real, {
      construct: (t, args: unknown[]) => Reflect.construct(t, args.length ? args : [at()]) as Date,
      apply: () => new Real(at()).toString(),
      get: (t, k) => (k === 'now' ? at : Reflect.get(t, k) as unknown),
    });
  }, back * 86_400_000);
}
