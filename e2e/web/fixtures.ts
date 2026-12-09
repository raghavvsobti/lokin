import { test as base, expect, type Page } from '@playwright/test';

type Stores = Record<string, Record<string, unknown>>;

/** Write persisted store state before the app boots. Keys are store names without the `lokin.` prefix. */
export async function seed(page: Page, stores: Stores) {
  await page.addInitScript((s: Stores) => {
    for (const [name, state] of Object.entries(s)) {
      localStorage.setItem(`lokin.${name}`, JSON.stringify({ state, version: 1 }));
    }
  }, stores);
}

/** A signed-in user with the app lock off, ready to use the app. */
export const signedIn: Stores = { settings: { signedIn: true, appLock: false, name: 'Test' } };

export const test = base.extend<{ app: Page }>({
  app: async ({ page }, use) => {
    await seed(page, signedIn);
    await use(page);
  },
});
export { expect };
