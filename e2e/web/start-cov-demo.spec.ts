import { expect, test, onWeekday } from './fixtures';

test.beforeEach(({ page }) => onWeekday(page));

const SAMPLE_NAMES = ['Raghhav', 'Asha', 'Kabir', 'Rohan', 'Mira', 'Davidoff'];

test('START-Demo-11 Try with sample data, then Sample data off and confirm, leaves an empty Today with the first day content', async ({ page }) => {
  test.slow();
  await page.goto('/');
  await page.getByText('Try with sample data').click();
  await expect(page.getByRole('link', { name: /^Streak, 24 days/ })).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Profile and settings' }).click();
  await page.getByText('Sample data', { exact: true }).last().click();
  await expect(page.getByText('Remove sample data?')).toBeVisible();
  await page.getByRole('button', { name: 'Remove sample data' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Start with one habit. Just one.').filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Add another next week. No burnout era.').filter({ visible: true })).toBeVisible();
  await expect(page.getByRole('link', { name: /^Streak, 24 days/ })).toHaveCount(0);
});

test('START-Demo-12 a fresh signed in phone shows no sample name on Today or in the tabs', async ({ app }) => {
  await app.goto('/');
  await expect(app.getByText('Start with one habit. Just one.').filter({ visible: true })).toBeVisible();
  for (const path of ['/', '/squad', '/glow', '/brain', '/stash']) {
    await app.goto(path);
    await expect(app.getByRole('button', { name: 'Profile and settings' })).toBeVisible();
    const text = await app.locator('body').innerText();
    for (const n of SAMPLE_NAMES) expect({ path, n, has: text.includes(n) }).toEqual({ path, n, has: false });
  }
});

test('START-Demo-13 with sample data on, the tabs show the artboard numbers', async ({ page }) => {
  test.slow();
  await page.goto('/');
  await page.getByText('Try with sample data').click();
  await expect(page.getByRole('link', { name: /^Streak, 24 days/ })).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(800);
  await page.goto('/stash');
  await expect(page.getByText('Tech flex').first()).toBeVisible();
  expect(await page.locator('body').innerText()).toMatch(/Tech flex\s+4\s/);
  await page.goto('/squad');
  await expect(page.getByText('Rohan').first()).toBeVisible();
  await page.goto('/glow');
  await expect(page.getByRole('button', { name: 'Profile and settings' })).toBeVisible();
  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/Nothing yet|Start with one habit/);
});
