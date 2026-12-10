import { expect, test } from './fixtures';

test('STASH-CarCheck-02 adding a car in miles shows its name and odometer in the header', async ({ app }) => {
  await app.goto('/CarCheck');
  await expect(app.getByText('Add your car')).toBeVisible();
  await app.getByText('Add car', { exact: true }).click();
  await app.getByLabel('Name or model').fill('Corolla');
  await app.getByRole('radio', { name: 'mi' }).or(app.getByText('mi', { exact: true })).first().click();
  await app.getByLabel(/^Odometer in/).fill('12000');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('Corolla. 12,000 mi')).toBeVisible();
});

async function addCar(app: import('@playwright/test').Page) {
  await app.goto('/CarCheck');
  await app.getByText('Add car', { exact: true }).click();
  await app.getByLabel('Name or model').fill('Corolla');
  await app.getByLabel(/^Odometer in/).fill('12000');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText(/^Corolla\./)).toBeVisible();
}

test('STASH-CarLogAdd-23 logging Engine oil and Wipers updates the rows and the history', async ({ app }) => {
  await addCar(app);
  await app.getByLabel('Log car work').click();
  await app.getByRole('checkbox', { name: 'Engine oil' }).click();
  await app.getByRole('checkbox', { name: 'Wipers' }).click();
  await app.getByLabel('Paid').fill('3000');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText(/Last: /)).toBeVisible();
  await expect(app.getByLabel(/^Wipers, /)).toBeVisible();
});

test('STASH-CarPart-18 after logging oil the part shows what is left and its history', async ({ app }) => {
  await addCar(app);
  await app.getByLabel('Log car work').click();
  await app.getByRole('checkbox', { name: 'Engine oil' }).click();
  await app.getByText('Save', { exact: true }).click();
  await app.getByLabel(/^Engine oil, /).click();
  await expect(app.getByText('Left', { exact: true })).toBeVisible();
  await expect(app.getByText('History', { exact: true })).toBeVisible();
});
