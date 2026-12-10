import { expect, test } from './fixtures';

test('TODAY-TodoEdit-18 create a task with two steps, tick one, progress reads "1 of 2 steps done"', async ({ app }) => {
  await app.goto('/TodoEdit');
  await app.getByLabel('Task', { exact: true }).fill('Pack for the trip');
  await app.getByText('Add a step', { exact: true }).click();
  await app.getByLabel('New step').fill('Pack bag');
  await app.getByLabel('New step').press('Enter');
  await app.getByLabel('New step').fill('Book cab');
  await app.getByLabel('New step').press('Enter');
  await expect(app.getByRole('checkbox', { name: 'Pack bag' })).toBeVisible();
  await expect(app.getByRole('checkbox', { name: 'Book cab' })).toBeVisible();
  await app.getByText('Save', { exact: true }).click();
  await app.getByLabel('Open Pack for the trip').click();
  await expect(app.getByText('0 of 2 steps done')).toBeVisible();
  await app.getByRole('checkbox', { name: 'Pack bag' }).click();
  await expect(app.getByText('1 of 2 steps done')).toBeVisible();
});

test('TODAY-TodoEdit-09 a new task keeps its place when a reminder is added from it', async ({ app }) => {
  await app.goto('/TodoEdit');
  await app.getByLabel('Task', { exact: true }).fill('Pay rent');
  await app.getByText('Remind me', { exact: true }).click();
  await expect(app.getByText('Remind me to')).toBeVisible();
  await expect(app.getByLabel('Remind me to', { exact: true })).toHaveValue('Pay rent');
});
