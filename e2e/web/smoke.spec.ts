import { expect, test } from './fixtures';

test('first run: Login leads with one path, Start on this phone, into onboarding', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Start on this phone')).toBeVisible();
  await expect(page.getByText('Continue with Google')).toHaveCount(0);
  await page.getByText('Start on this phone').click();
  await page.getByLabel('Name').fill('Test');
  await page.getByText('Continue', { exact: true }).click();
  await expect(page.getByText('What do you want Betterish for?')).toBeVisible();
});

test('signed-in user sees Today and every tab opens', async ({ app }) => {
  test.slow();
  await app.goto('/');
  await expect(app.getByText('Today').first()).toBeVisible();
  const tabs: [string, RegExp][] = [['Squad', /\/squad$/], ['Glow', /\/glow$/], ['Brain', /\/brain$/], ['Stash', /\/stash$/], ['More', /\/more$/], ['Today', /\/$/]];
  for (const [tab, url] of tabs) {
    // Tab roots stay mounted under each other, each with its own bar: use the bar on screen.
    // Labels read "Brain, tab 4 of 6", so match the start of the name.
    const name = new RegExp(`^${tab}, tab`);
    await app.getByRole('tab', { name }).filter({ visible: true }).first().click();
    await expect(app).toHaveURL(url, { timeout: 15_000 });
    await expect(app.getByRole('tab', { name, selected: true }).filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 });
  }
});
