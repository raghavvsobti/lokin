import { expect, test } from './fixtures';

test('LEARN-WordCheck-16 two due words: Flip, Easy, Easy shows the summary and nothing is due on Word drop', async ({ app }) => {
  await app.goto('/Dictionary');
  const search = app.getByLabel('Search the word list');
  await search.fill('laconic');
  await app.getByLabel('Save Laconic').click();
  await search.fill('ebullient');
  await app.getByLabel('Save Ebullient').click();
  await app.goto('/WordCheck');
  await expect(app.getByText('1 of 2')).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await app.getByText('Flip', { exact: true }).click();
    await app.getByLabel(/^Easy, /).click();
  }
  await expect(app.getByText('All done')).toBeVisible();
  await expect(app.getByText('2 words checked. See you tomorrow.')).toBeVisible();
  await expect(app.getByText('Easy 2, Kinda 0, Forgot 0')).toBeVisible();
  await app.getByText('Back to Word drop', { exact: true }).click();
  await expect(app.getByText('Nothing due', { exact: true })).toBeVisible();
});

test('LEARN-Journal-19 a page written on the web is still there after a reload', async ({ app }) => {
  await app.goto('/Journal');
  await app.getByPlaceholder('Write a few lines').fill('Walked by the river and felt calm');
  await app.waitForTimeout(1500);
  await app.reload();
  await expect(app.getByPlaceholder('Write a few lines')).toHaveValue('Walked by the river and felt calm');
});

test('LEARN-Mood-17 saving a Low page shows a Low count of 1 and a Low cell on Vibe check', async ({ app }) => {
  await app.goto('/Journal');
  await app.getByPlaceholder('Write a few lines').fill('A heavy day');
  await app.getByLabel('Low', { exact: true }).click();
  await app.getByText('Save', { exact: true }).click();
  await app.waitForTimeout(500);
  await app.goto('/Mood');
  await expect(app.getByText('low', { exact: true }).locator('..')).toContainText('1');
  await expect(app.getByLabel(/, Low$/)).toHaveCount(1);
  await expect(app.getByLabel(/, Good$/)).toHaveCount(0);
  await expect(app.getByText('Nothing logged yet. Pick a mood above or write a page.')).toHaveCount(0);
});
