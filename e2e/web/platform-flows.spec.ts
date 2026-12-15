import { expect, seed, test } from './fixtures';

const SAMPLE_NAMES = ['Raghhav', 'Asha', 'Kabir', 'Rohan', 'Mira', 'Davidoff', 'Kut Kings'];

test('PLATFORM-Store-06 a fresh web build opens on the first day with no sample name and no inbox count', async ({ app }) => {
  await app.goto('/');
  await expect(app.getByText('Start with one habit. Just one.')).toBeVisible({ timeout: 15_000 });
  const text = await app.locator('body').innerText();
  for (const n of SAMPLE_NAMES) expect(text).not.toContain(n);
  await expect(app.getByRole('link', { name: /Notifications, \d+ new/ })).toHaveCount(0);
  await expect(app.getByLabel(/Notifications/).first()).toBeVisible();
});

test('PLATFORM-Store-07 Try with sample data shows the artboard habits and Settings shows the Sample data chip', async ({ page }) => {
  test.slow();
  await page.goto('/');
  await page.getByText('Try with sample data').click();
  await expect(page.getByText('Pooja').first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('Pooja').first()).toBeVisible();
  await page.getByRole('button', { name: 'Profile and settings' }).click();
  await expect(page).toHaveURL(/\/Settings$/);
  await expect(page.getByText('Sample data', { exact: true }).first()).toBeVisible();
  await expect
    .poll(async () => JSON.parse((await page.evaluate(() => localStorage.getItem('lokin.settings'))) ?? '{}').state?.demo, { timeout: 5_000 })
    .toBe(true);
});

test('PLATFORM-Stats-20 adding a habit, ticking it and adding a task and a skill move the Today header, the streak and the Brain trail together', async ({ app }) => {
  test.slow();
  await app.goto('/HabitAdd');
  await app.getByLabel('Habit', { exact: true }).fill('Gym');
  await app.getByText('Save', { exact: true }).click();
  await app.goto('/');
  await expect(app.getByLabel(/^0 of 1 done/)).toBeVisible({ timeout: 15_000 });
  await expect(app.getByRole('link', { name: /^Streak, 0 days/ })).toBeVisible();
  await app.getByRole('checkbox', { name: 'Tick Gym' }).first().click();
  await expect(app.getByLabel(/^1 of 1 done/)).toBeVisible();
  await app.goto('/TodoEdit');
  await app.getByLabel('Task', { exact: true }).fill('Pay rent');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('Pay rent')).toBeVisible();
  await app.goto('/brain');
  await expect(app.getByText('No skills')).toBeVisible();
  await app.goto('/Grow');
  await app.getByLabel('Add skill').click();
  await app.getByLabel('Skill name').fill('Guitar');
  await app.getByLabel('Hours to reach').fill('10');
  await app.getByText('Save', { exact: true }).last().click();
  await app.goto('/brain');
  await expect(app.getByText('1 skill')).toBeVisible();
  await expect(app.getByText('No skills')).toHaveCount(0);
});

test('PLATFORM-Notify-34 on web the Inbox shows a pushed item and the browser logs no notification error', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const at = Date.now() - 60_000;
  await seed(page, {
    settings: { mode: 'local', onboarded: true, appLock: false, name: 'Test', tourSeen: true },
    inbox: { items: [{ id: 'i1', createdAt: at, updatedAt: at, deletedAt: null, key: 'water:x', fireAt: at, kind: 'water', title: 'Water check', body: 'Drink one glass now.', to: 'Water', receivedAt: at, readAt: null, openedAt: null, source: 'delivered' }] },
  });
  await page.goto('/Inbox');
  await expect(page.getByText('Water check').first()).toBeVisible({ timeout: 15_000 });
  expect(errors.filter((e) => /notification|Notification|not available on web/i.test(e))).toEqual([]);
});
