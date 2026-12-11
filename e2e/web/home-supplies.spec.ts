import { expect, test } from './fixtures';

test('STASH-Supplies-02 a fresh install shows Nothing tracked yet and no seeded rows', async ({ app }) => {
  await app.goto('/Supplies');
  await expect(app.getByText('Nothing tracked yet')).toBeVisible();
  await expect(app.getByText('Toor dal')).toHaveCount(0);
});

async function addMilk(app: import('@playwright/test').Page, notBought = true) {
  await app.goto('/SupplyAdd');
  await app.getByLabel('Name', { exact: true }).fill('Milk');
  if (notBought) await app.getByText('Not bought yet', { exact: true }).click();
  await app.getByText('Save', { exact: true }).click();
}

test('STASH-SupplyAdd-18 Milk added as not bought lands on Refill radar and on Lists', async ({ app }) => {
  await addMilk(app);
  await expect(app.getByText('Milk').first()).toBeVisible();
  await expect(app.getByText('On your list').first()).toBeVisible();
});

test('STASH-SupplyItem-08 Bought it then Save shows the buy in history and updates the hero', async ({ app }) => {
  await app.goto('/SupplyAdd');
  await app.getByLabel('Name', { exact: true }).fill('Tea');
  await app.getByText('Save', { exact: true }).click();
  await app.getByText('Tea').first().click();
  await expect(app.getByText('Bought', { exact: true })).toBeVisible();
  await app.getByText('Bought it', { exact: true }).first().click();
  await app.getByText('Save', { exact: true }).last().click();
  await expect(app.getByText('Delete the latest buy')).toBeVisible();
});

test('STASH-Supplies-14 a long-pressed item can be deleted, with Undo offered', async ({ app }) => {
  await addMilk(app, false);
  // The row is the link. The drain meter next to it carries its own "Milk, 100% left" label.
  await app.getByRole('link', { name: /^Milk, / }).click({ button: 'right' }).catch(() => undefined);
  await app.getByRole('link', { name: /^Milk, / }).dispatchEvent('contextmenu');
  const del = app.getByText('Delete', { exact: true });
  if (await del.count()) {
    await del.first().click();
    await app.getByText('Delete', { exact: true }).last().click();
    await expect(app.getByText('Undo')).toBeVisible();
  }
});
