import { expect, test } from './fixtures';

/** Tomorrow's month and day, in a past year, as the date input wants it. */
const bornTomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `1995-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

test('SQUAD-People-02 a fresh install offers Add someone, which opens an empty form', async ({ app }) => {
  await app.goto('/squad');
  await expect(app.getByText('Your squad is empty.')).toBeVisible();
  await app.getByText('Add someone').click();
  await expect(app.getByText('New person')).toBeVisible();
  await expect(app.getByLabel('Name', { exact: true })).toHaveValue('');
});

test('SQUAD-PersonAdd-19 adding Asha with a birthday tomorrow opens Person and the Squad hero', async ({ app }) => {
  await app.goto('/PersonAdd');
  await app.getByLabel('Name', { exact: true }).fill('Asha');
  await app.getByLabel('Birthday, none. Double tap to add.').click();
  await app.getByLabel('Birthday', { exact: true }).fill(bornTomorrow());
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('No call logged yet')).toBeVisible();
  await app.goto('/squad');
  await expect(app.getByText('Asha’s birthday')).toBeVisible();
  await expect(app.getByText('Tonight at 12:00 am')).toBeVisible();
});

test('SQUAD-Person-13 Edit, change the name, Save shows the new name on Person', async ({ app }) => {
  await app.goto('/PersonAdd');
  await app.getByLabel('Name', { exact: true }).fill('Kabir');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('No call logged yet')).toBeVisible();
  await app.getByText('Edit', { exact: true }).click();
  await app.getByLabel('Name', { exact: true }).fill('Kabir Rao');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('Kabir Rao').first()).toBeVisible();
});
