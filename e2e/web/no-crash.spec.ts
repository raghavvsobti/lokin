import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from './fixtures';

// Every screen must open on a fresh install (empty stores) without a runtime error and show content.
const appDir = path.resolve(__dirname, '../../src/app');
const screens = fs
  .readdirSync(appDir)
  .filter((f) => f.endsWith('.tsx') && !f.startsWith('_') && !f.startsWith('+'))
  .map((f) => f.replace(/\.tsx$/, ''));

for (const name of screens) {
  test(`PLATFORM-Conformance-${name} opens on empty data without an error or a blank page`, async ({ app }) => {
    const errors: string[] = [];
    app.on('pageerror', (e) => errors.push(e.message));
    await app.goto(name === 'index' ? '/' : `/${name}`);
    await expect.poll(async () => (await app.locator('body').innerText()).trim().length, { timeout: 15_000 }).toBeGreaterThan(0);
    await app.waitForTimeout(300);
    expect(errors).toEqual([]);
  });
}
