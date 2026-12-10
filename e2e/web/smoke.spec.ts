import { expect, test } from './fixtures';

test('first run: Login leads with one path, Start on this phone, into onboarding', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Start on this phone')).toBeVisible();
  await expect(page.getByText('Continue with Google')).toHaveCount(0);
  await page.getByText('Start on this phone').click();
  await page.getByLabel('Name').fill('Test');
  await page.getByText('Continue', { exact: true }).click();
  await expect(page.getByText('When do you wake up?')).toBeVisible();
});

test('signed-in user sees Today and every tab opens', async ({ app }) => {
  await app.goto('/');
  await expect(app.getByText('Today').first()).toBeVisible();
  const tabs: [string, RegExp][] = [['Squad', /\/squad$/], ['Glow', /\/glow$/], ['Brain', /\/brain$/], ['Stash', /\/stash$/], ['Today', /\/$/]];
  for (const [tab, url] of tabs) {
    await app.getByRole('tab', { name: tab }).click();
    await expect(app).toHaveURL(url);
  }
});
