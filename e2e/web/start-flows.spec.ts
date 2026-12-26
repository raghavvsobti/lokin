import { expect, seed, signedIn, test, onWeekday } from './fixtures';

test.beforeEach(({ page }) => onWeekday(page));

const SAMPLE_NAMES = ['Raghhav', 'Asha', 'Kabir', 'Rohan', 'Mira', 'Davidoff'];

async function startOnThisPhone(page: import('@playwright/test').Page, name = 'Test') {
  await page.goto('/');
  await page.getByText('Start on this phone').click();
  await page.getByLabel('Name').fill(name);
  await page.getByText('Continue', { exact: true }).click();
  await expect(page.getByText('What do you want Betterish for?').first()).toBeVisible({ timeout: 15_000 });
  await page.getByText('Next', { exact: true }).click();
  await expect(page.getByText('Set your day').first()).toBeVisible();
}

const STEP_TITLES = ['Pick a habit to start', 'Birthdays', 'Lock Betterish with your fingerprint?'];

test('START-Gate-05 and START-Login-06 a fresh phone opening /Water gets Login and never Water or Today', async ({ page }) => {
  await page.goto('/Water');
  await expect(page.getByText('Start on this phone')).toBeVisible();
  await expect(page).toHaveURL(/\/Login$/);
  await expect(page.getByText('Your data stays in this browser.')).toBeVisible();
  await expect(page.getByText('Encrypted', { exact: false })).toHaveCount(0);
});

test('START-Onb-16 walking onboarding with two habits lands on Today with those habits and no sample people', async ({ page }) => {
  test.slow();
  await startOnThisPhone(page);
  await page.getByText('Next', { exact: true }).click();
  await expect(page.getByText('Pick a habit to start')).toBeVisible();
  await page.getByRole('checkbox', { name: 'Gym' }).click();
  await page.getByRole('checkbox', { name: 'Read' }).click();
  for (const title of ['Birthdays', 'Lock Betterish with your fingerprint?']) {
    await page.getByText('Next', { exact: true }).click();
    await expect(page.getByText(title).first()).toBeVisible();
  }
  await page.getByText('Next', { exact: true }).click();
  await expect(page.getByText('Permissions are for the phone app.')).toBeVisible();
  await page.getByText('Continue', { exact: true }).click();
  // The tour opens once after setup. Skip it to reach Today.
  await expect(page.getByText('Your whole life, one app.')).toBeVisible();
  await page.getByRole('button', { name: 'Skip the tour' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Gym').first()).toBeVisible();
  await expect(page.getByText('Read').first()).toBeVisible();
  const text = await page.locator('body').innerText();
  for (const n of SAMPLE_NAMES) expect(text).not.toContain(n);
});

test('START-First-11 and START-Demo-12 finishing onboarding with no habits shows the first day, no sample names', async ({ page }) => {
  test.slow();
  await startOnThisPhone(page);
  for (const title of STEP_TITLES) {
    await page.getByText('Skip', { exact: true }).click();
    await expect(page.getByText(title).first()).toBeVisible();
  }
  await page.getByText('Skip', { exact: true }).click();
  await expect(page.getByText('Permissions are for the phone app.')).toBeVisible();
  await page.getByText('Continue', { exact: true }).click();
  // The tour opens once after setup. Skip it to reach Today.
  await expect(page.getByText('Your whole life, one app.')).toBeVisible();
  await page.getByRole('button', { name: 'Skip the tour' }).click();
  await expect(page.getByText('Start with one habit. Just one.')).toBeVisible();
  await expect(page.getByText('Add another next week. No burnout era.')).toBeVisible();
  const text = await page.locator('body').innerText();
  for (const n of SAMPLE_NAMES) expect(text).not.toContain(n);
});

test('START-Login-07, START-Demo-13 and START-Demo-11 sample data shows the artboards, and turning it off leaves an empty Today', async ({ page }) => {
  test.slow();
  await page.goto('/');
  await page.getByText('Try with sample data').click();
  // Pooja runs every day. Office is a weekday habit, so it is missing from Today on a weekend.
  await expect(page.getByText('Pooja').first()).toBeVisible({ timeout: 15_000 });
  // Settings save after a short debounce: wait for the write instead of reading at once.
  await expect
    .poll(async () => JSON.parse((await page.evaluate(() => localStorage.getItem('lokin.settings'))) ?? '{}').state?.demo, { timeout: 5_000 })
    .toBe(true);
  await page.getByRole('button', { name: 'Profile and settings' }).click();
  await page.getByText('Sample data', { exact: true }).last().click();
  await expect(page.getByText('Anything you added while trying it goes too.')).toBeVisible();
  await page.getByRole('button', { name: 'Remove sample data' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Start with one habit. Just one.').filter({ visible: true })).toBeVisible();
  await expect(page.getByText('Pooja').filter({ visible: true })).toHaveCount(0);
});

test('START-Setup-11 the web Setup says permissions are for the phone and Done returns to Settings', async ({ app }) => {
  await app.goto('/Settings');
  await app.getByText('Permissions', { exact: true }).click();
  await expect(app.getByText('Permissions are for the phone app.')).toBeVisible();
  await expect(app.getByRole('link', { name: 'Back to Settings' })).toBeVisible();
  await app.getByText('Done', { exact: true }).click();
  await expect(app).toHaveURL(/\/Settings$/);
});

test('START-QuickAdd-21 drank 500 ml goes to Water with Undo', async ({ app }) => {
  await app.goto('/QuickAdd');
  await app.getByLabel('What happened?').fill('drank 500 ml');
  await expect(app.getByText('Water, 500 ml')).toBeVisible();
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('Undo')).toBeVisible();
  await app.goto('/Water');
  await expect(app.getByText('0.5 L').first()).toBeVisible();
});

test('START-Inbox-15 a pushed item shows on Inbox and a tap opens its screen', async ({ page }) => {
  const at = Date.now() - 60_000;
  await seed(page, {
    ...signedIn,
    inbox: { items: [{ id: 'i1', createdAt: at, updatedAt: at, deletedAt: null, key: 'water:x', fireAt: at, kind: 'water', title: 'Water check', body: 'Drink one glass now.', to: 'Water', receivedAt: at, readAt: null, openedAt: null, source: 'delivered' }] },
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Notifications, 1 new' })).toBeVisible();
  await page.getByRole('button', { name: 'Notifications, 1 new' }).click();
  await expect(page.getByText('Water check')).toBeVisible();
  await page.getByText('Water check').click();
  await expect(page).toHaveURL(/\/Water$/);
});

test('START-Settings-19 Dark appearance survives a reload', async ({ page }) => {
  // Seed once only: the shared fixture writes settings on every load, which would undo the choice.
  await page.addInitScript(() => {
    if (!localStorage.getItem('lokin.settings')) localStorage.setItem('lokin.settings', JSON.stringify({ state: { mode: 'local', onboarded: true, name: 'Test', tourSeen: true }, version: 2 }));
  });
  await page.goto('/Settings');
  await page.getByText('Appearance', { exact: true }).click();
  await page.getByText('Dark', { exact: true }).click();
  await page.getByText('Done', { exact: true }).click();
  await expect(page.getByRole('button', { name: 'Appearance Dark' })).toBeVisible();
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Appearance Dark' })).toBeVisible();
  await expect
    .poll(async () => JSON.parse((await page.evaluate(() => localStorage.getItem('lokin.settings'))) ?? '{}').state?.appearance, { timeout: 5_000 })
    .toBe('dark');
});

test('START-TabHeader-13 keyboard focus moves logo, search, bell, avatar', async ({ app }) => {
  await app.goto('/squad');
  await expect(app.getByRole('button', { name: 'Betterish home' })).toBeVisible();
  await app.getByRole('button', { name: 'Betterish home' }).focus();
  await app.keyboard.press('Tab');
  await expect(app.getByRole('button', { name: 'Search' })).toBeFocused();
  await app.keyboard.press('Tab');
  await expect(app.getByRole('button', { name: /^Notifications/ })).toBeFocused();
  await app.keyboard.press('Tab');
  await expect(app.getByRole('button', { name: 'Profile and settings' })).toBeFocused();
});
