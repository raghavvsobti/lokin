import { expect, test } from './fixtures';

const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

async function addDentist(app: import('@playwright/test').Page) {
  await app.goto('/EventAdd');
  await app.getByLabel('Title').fill('Dentist');
  await app.getByLabel('Date', { exact: true }).fill(tomorrow());
  await app.getByLabel('Time', { exact: true }).fill('09:00');
  await app.getByLabel('Save').click();
}

test('SQUAD-EventAdd-31 adding Dentist for tomorrow at 9:00 shows it on Calendar and on Today', async ({ app }) => {
  await addDentist(app);
  await app.goto('/Calendar');
  await expect(app.getByText('Dentist').first()).toBeVisible();
  await app.goto('/');
  await expect(app.getByText('Dentist').first()).toBeVisible();
});

test('SQUAD-Calendar-26 an event added for tomorrow shows in the month with a dot on its day', async ({ app }) => {
  await addDentist(app);
  await app.goto('/Calendar');
  await expect(app.getByText('Dentist').first()).toBeVisible();
  // The day may also be a holiday, which counts as an item of its own.
  const day = Number(tomorrow().slice(8));
  await expect(app.getByLabel(new RegExp(`\\b${day} \\w+.*\\b[1-9]\\d* items?`)).first()).toBeVisible();
});

test('SQUAD-Fast-23 adding a Fast from EventAdd opens the Fast screen with its next dates', async ({ app }) => {
  await app.goto('/EventAdd');
  await app.getByText('Fast', { exact: true }).first().click();
  await app.getByLabel('Save').click();
  await expect(app.getByText('Coming up')).toBeVisible();
  await expect(app.getByText('Remind me')).toBeVisible();
});
