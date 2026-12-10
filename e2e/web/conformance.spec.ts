import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from './fixtures';

// F14 defaults that need a real browser. The jest suite (test/screens/conformance.test.tsx)
// covers the rest. FOUND-Screen-01 on empty data is already covered by no-crash.spec.ts.
const appDir = path.resolve(__dirname, '../../src/app');
const screens = fs
  .readdirSync(appDir)
  .filter((f) => f.endsWith('.tsx') && !f.startsWith('_') && !f.startsWith('+'))
  .map((f) => f.replace(/\.tsx$/, ''));

for (const name of screens) {
  test(`FOUND-Screen-08 ${name} opens with no network and no runtime error`, async ({ app, baseURL }) => {
    const errors: string[] = [];
    app.on('pageerror', (e) => errors.push(e.message));
    // Only this app's own files load. Anything else (fonts from a CDN, images, APIs) is refused.
    await app.route('**/*', (route) => (route.request().url().startsWith(baseURL ?? '') ? route.continue() : route.abort()));
    await app.goto(name === 'index' ? '/' : `/${name}`);
    await expect.poll(async () => (await app.locator('body').innerText()).trim().length, { timeout: 15_000 }).toBeGreaterThan(0);
    await app.waitForTimeout(300);
    expect(errors).toEqual([]);
  });
}
