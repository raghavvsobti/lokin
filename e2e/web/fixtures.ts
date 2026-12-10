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
export const signedIn: Stores = { settings: { mode: 'local', onboarded: true, signedIn: true, appLock: false, name: 'Test' } };

export const test = base.extend<{ app: Page }>({
  app: async ({ page }, use) => {
    await seed(page, signedIn);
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
