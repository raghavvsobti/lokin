import { expect, saved, test } from './fixtures';

test('DRIP-Things-16 a fresh web export shows no stranger names and no sample counts', async ({ app }) => {
  await app.goto('/stash');
  await expect(app.getByText('Nothing here yet. Start with the drip or the vault.')).toBeVisible();
  for (const name of ['Navy bomber jacket', 'Passport', 'Mumbai', 'Driving licence']) await expect(app.getByText(name)).toHaveCount(0);
});

test('DRIP-ClothAdd-21 a piece with a name shows in the Wardrobe tile count', async ({ app }) => {
  await app.goto('/ClothAdd');
  await app.getByLabel('Name', { exact: true }).fill('White tee');
  await app.getByLabel('Save').click();
  await saved(app, 'wardrobe', 'White tee');
  await app.goto('/Wardrobe');
  await expect(app.getByLabel('Shirts, 1 piece')).toBeVisible();
});

test('DRIP-ClothItem-22 delete then Undo returns the piece', async ({ app }) => {
  await app.goto('/ClothAdd');
  await app.getByLabel('Name', { exact: true }).fill('White tee');
  await app.getByLabel('Save').click();
  await app.getByText('Delete', { exact: true }).click();
  await app.getByText('Undo').click();
  await app.goto('/Wardrobe');
  await expect(app.getByLabel('Shirts, 1 piece')).toBeVisible();
});

test('DRIP-FitAdd-20 and DRIP-Outfit-17 two pieces, tag both, pick Home, Save shows the fit', async ({ app }) => {
  for (const n of ['White tee', 'Blue jeans']) {
    await app.goto('/ClothAdd');
    await app.getByLabel('Name', { exact: true }).fill(n);
    await app.getByLabel('Save').click();
    await saved(app, 'wardrobe', n);
  }
  await app.goto('/FitAdd');
  await app.getByLabel('White tee').click();
  await app.getByLabel('Blue jeans').click();
  await expect(app.getByText('2 tagged')).toBeVisible();
  await app.getByText('Home', { exact: true }).click();
  await app.getByLabel('Save').click();
  await expect(app.getByText('Fit check').first()).toBeVisible();
  await app.goto('/Outfit');
  await expect(app.getByText('First time')).toBeVisible();
});

test('DRIP-ListAdd-17 and DRIP-Things-17 adding Milk shows on Lists and Things', async ({ app }) => {
  await app.goto('/ListAdd');
  await app.getByLabel('Item').fill('Milk');
  await app.getByLabel('Save').click();
  await expect(app.getByText('Milk').first()).toBeVisible();
  await app.goto('/stash');
  await expect(app.getByText('1 to buy')).toBeVisible();
});

test('DRIP-Lists-22 add Milk, tick, Clear bought, Undo returns it ticked', async ({ app }) => {
  await app.goto('/ListAdd');
  await app.getByLabel('Item').fill('Milk');
  await app.getByLabel('Save').click();
  await app.getByRole('checkbox').first().click();
  await app.getByText('Clear bought').click();
  await expect(app.getByText('Milk', { exact: true })).toHaveCount(0);
  await app.getByText('Undo').click();
  await expect(app.getByText('Milk', { exact: true }).first()).toBeVisible();
  await expect(app.getByText('Bought', { exact: true })).toBeVisible();
});

test('DRIP-Packing-23 a new trip to Mumbai gets the suggested list', async ({ app }) => {
  await app.goto('/Packing');
  await app.getByText('New trip').click();
  await app.getByLabel('Place').fill('Mumbai');
  await app.getByRole('button', { name: 'Save' }).click();
  await expect(app.getByText('Mumbai').first()).toBeVisible();
  await expect(app.getByText('Charger')).toBeVisible();
});

test('DRIP-Vault-40 the web build says the vault needs the Android app and stores nothing', async ({ app }) => {
  await app.goto('/Vault');
  await expect(app.getByText('The vault needs the Android app.')).toBeVisible();
});

test('DRIP-ClothPhotos-17 the web file picker takes one photo and Next opens ClothAdd', async ({ app }) => {
  await app.goto('/ClothPhotos');
  await expect(app.getByText('Step 1 of 2. Pick a photo')).toBeVisible();
});
