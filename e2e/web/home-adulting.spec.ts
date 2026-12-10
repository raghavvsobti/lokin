import { expect, test } from './fixtures';

test('STASH-Home-02 a fresh install shows Adulting with no seeded chores or warranty', async ({ app }) => {
  await app.goto('/Home');
  await expect(app.getByText('Nothing to keep up with yet. Tap + for things like PUC, AC cleaning, a service.')).toBeVisible();
  await expect(app.getByText('Washing machine')).toHaveCount(0);
  await expect(app.getByText('AC cleaning', { exact: true })).toHaveCount(0);
});

test('STASH-HomeAdd-14 an existing chore can be edited then deleted, leaving Adulting with Undo shown', async ({ app }) => {
  await app.goto('/HomeAdd');
  await app.getByLabel('What needs doing').fill('Roof check');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('Roof check').first()).toBeVisible();
  await app.getByLabel(/^Roof check, /).click();
  await app.getByText('Edit', { exact: true }).click();
  await app.getByText('Delete this chore').click();
  await app.getByText('Delete', { exact: true }).last().click();
  await expect(app.getByText('Undo')).toBeVisible();
  await expect(app.getByLabel(/^Roof check, /)).toHaveCount(0);
});
