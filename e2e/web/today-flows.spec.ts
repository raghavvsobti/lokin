import { expect, test } from './fixtures';

test('TODAY-Main-02 a fresh install shows the empty state and Add a habit opens HabitAdd', async ({ app }) => {
  await app.goto('/');
  await expect(app.getByText('No habits yet. Add your first one.')).toBeVisible();
  await app.getByText('Add a habit').first().click();
  await expect(app.getByText('New habit')).toBeVisible();
});

test('TODAY-HabitAdd-17 add a habit then see it on Main', async ({ app }) => {
  await app.goto('/HabitAdd');
  await app.getByLabel('Habit', { exact: true }).fill('Gym');
  await app.getByText('Save', { exact: true }).click();
  await app.goto('/');
  await expect(app.getByText('Gym').first()).toBeVisible();
});

test('TODAY-Todo-17 create a task, tick it, see it in Done', async ({ app }) => {
  await app.goto('/TodoEdit');
  await app.getByLabel('Task', { exact: true }).fill('Pay rent');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('Pay rent')).toBeVisible();
  await app.getByLabel('Pay rent, not done').click();
  await app.getByText('Done', { exact: true }).first().click();
  await expect(app.getByText('Pay rent')).toBeVisible();
});

test('TODAY-Alarms-01 an empty Alarms screen says so', async ({ app }) => {
  await app.goto('/Alarms');
  await expect(app.getByText('No alarms yet. Add one with +.')).toBeVisible();
});
