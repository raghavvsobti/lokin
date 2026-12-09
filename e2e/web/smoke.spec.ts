import { expect, test } from './fixtures';

test('signed-out user lands on Login', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Continue with Google')).toBeVisible();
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
