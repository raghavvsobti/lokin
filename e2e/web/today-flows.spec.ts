import { expect, test } from './fixtures';

test('TODAY-Main-02 a fresh install shows the first day and Add a habit leads to an empty HabitAdd', async ({ app }) => {
  await app.goto('/');
  await expect(app.getByText('Start with one habit. Just one.')).toBeVisible();
  await app.getByText('Add a habit').first().click();
  await expect(app).toHaveURL(/Routine/);
  await app.getByLabel('Add habit').last().click();
  await expect(app.getByText('New habit')).toBeVisible();
  await expect(app.getByLabel('Habit', { exact: true })).toHaveValue('');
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
  await expect(app.getByText('Pay rent', { exact: true })).toBeVisible();
});

test('TODAY-Alarms-01 an empty Alarms screen says so', async ({ app }) => {
  await app.goto('/Alarms');
  await expect(app.getByText('No alarms yet. Add one with +.')).toBeVisible();
});

test('TODAY-AlarmEdit-17 create an alarm, it shows in Alarms with the browser banner', async ({ app }) => {
  await app.goto('/AlarmEdit');
  await app.getByLabel('Alarm', { exact: true }).fill('Stretch');
  await app.getByText('Save', { exact: true }).click();
  await app.goto('/Alarms');
  await expect(app.getByText('Stretch. Every day. Notification')).toBeVisible();
  await expect(app.getByText('Alerts work in the app, not in the browser.')).toBeVisible();
});

test('TODAY-Tasks-15 add a reminder, tick it, it shows Done', async ({ app }) => {
  await app.goto('/RemindEdit');
  await app.getByLabel('Remind me to', { exact: true }).fill('Bins out');
  await app.getByText('Save', { exact: true }).click();
  await app.goto('/Tasks');
  await app.getByLabel('Bins out, not done').click();
  await expect(app.getByLabel('Bins out, done')).toBeVisible();
});
