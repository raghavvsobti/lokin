import { expect, saved, test } from './fixtures';

test('DRIP-Things-17 one piece and one shopping item show as 1 and 1 to buy on Stash', async ({ app }) => {
  await app.goto('/ClothAdd');
  await app.getByLabel('Name', { exact: true }).fill('White tee');
  await app.getByLabel('Save').click();
  await saved(app, 'wardrobe', 'White tee');
  await app.goto('/ListAdd');
  await app.getByLabel('Item').fill('Milk');
  await app.getByLabel('Save', { exact: true }).click();
  // Wait for the write before leaving, or Stash can load before Milk is saved.
  await saved(app, 'lists', 'Milk');
  await app.goto('/stash');
  await expect(app.getByLabel('The drip, 1 piece')).toBeVisible();
  await expect(app.getByText('1 to buy')).toBeVisible();
});

test('DRIP-Outfit-17 two pieces, log a fit, and Fit check shows the fit', async ({ app }) => {
  for (const n of ['White tee', 'Blue jeans']) {
    await app.goto('/ClothAdd');
    await app.getByLabel('Name', { exact: true }).fill(n);
    await app.getByLabel('Save').click();
    await saved(app, 'wardrobe', n);
  }
  await app.goto('/FitAdd');
  await app.getByLabel('White tee').click();
  await app.getByLabel('Blue jeans').click();
  await app.getByText('Office', { exact: true }).click();
  await app.getByLabel('Save').click();
  await app.goto('/Outfit');
  await expect(app.getByLabel('Today, Office, 2 pieces, First time')).toBeVisible();
});

test('DRIP-DocAdd-32 the web export says The vault needs the Android app. on DocAdd', async ({ app }) => {
  await app.goto('/DocAdd');
  await expect(app.getByText('The vault needs the Android app.')).toBeVisible();
  await expect(app.getByLabel('Name', { exact: true })).toHaveCount(0);
});
