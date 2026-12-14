import { expect, test } from './fixtures';

test('NAV-Tab-03 on a person page, tapping the Squad tab goes back to the Squad root', async ({ app }) => {
  await app.goto('/squad');
  await app.goto('/PersonAdd');
  await app.getByLabel('Name', { exact: true }).fill('Kabir');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('No call logged yet')).toBeVisible();
  await app.getByRole('tab', { name: /^Squad, tab/ }).filter({ visible: true }).first().click();
  await expect(app).toHaveURL(/\/squad$/);
  await expect(app.getByText('No call logged yet')).toHaveCount(0);
});
