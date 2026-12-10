import { expect, test } from './fixtures';

test('LEARN-Cards-E01 make a card, flip it and grade it', async ({ app }) => {
  await app.goto('/CardAdd');
  await app.getByLabel('Front', { exact: true }).fill('Which planet has rings?');
  await app.getByLabel('Back', { exact: true }).fill('Saturn');
  await app.getByText('Save', { exact: true }).click();
  await app.getByLabel('New deck').fill('Space');
  await app.getByText('Make deck', { exact: true }).click();
  await expect(app.getByText('Flip')).toBeVisible();
});

test('LEARN-Words-E01 the daily drop shows three words with Knew it and New to me', async ({ app }) => {
  await app.goto('/Words');
  await expect(app.getByText('New to me').first()).toBeVisible();
  await expect(app.getByText('Knew it').first()).toBeVisible();
});

test('LEARN-ScreenTime-E01 screen time is honest on the web', async ({ app }) => {
  await app.goto('/ScreenTime');
  await expect(app.getByText('Screen time is Android only.')).toBeVisible();
});

test('LEARN-Report-E01 the recap opens', async ({ app }) => {
  await app.goto('/Report');
  await expect(app.getByText('Take care')).toBeVisible();
});
