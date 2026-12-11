import { expect, test } from './fixtures';

test('STASH-Gadgets-02 a fresh install opens Tech flex with no seeded gadget and Add a gadget opens the form', async ({ app }) => {
  await app.goto('/Gadgets');
  await expect(app.getByText('Your tech goes here')).toBeVisible();
  await expect(app.getByText('Laptop', { exact: true })).toHaveCount(0);
  await app.getByRole('button', { name: 'Add a gadget' }).click();
  await expect(app.getByText('New gadget')).toBeVisible();
});

test('STASH-GadgetAdd-21 a new gadget opens on its own screen and appears in Tech flex', async ({ app }) => {
  await app.goto('/GadgetAdd');
  await app.getByLabel('Name', { exact: true }).fill('Camera body');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('Camera body').first()).toBeVisible();
  await app.goto('/Gadgets');
  await expect(app.getByText('Camera body').first()).toBeVisible();
  await expect(app.getByText('1 gadget', { exact: false }).first()).toBeVisible();
});

test('STASH-GadgetItem-11 deleting a gadget from its menu lands on Tech flex with an Undo', async ({ app }) => {
  await app.goto('/GadgetAdd');
  await app.getByLabel('Name', { exact: true }).fill('Camera body');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('Camera body').first()).toBeVisible();
  await app.getByRole('button', { name: 'More' }).click();
  await app.getByText('Delete', { exact: true }).click();
  await app.getByText('Delete', { exact: true }).last().click();
  await expect(app.getByText('Undo')).toBeVisible();
  await expect(app.getByText('Your tech goes here')).toBeVisible();
});
