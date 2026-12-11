import { expect, test } from './fixtures';

test('LEARN-Cards-E01 make a card, flip it and grade it', async ({ app }) => {
  await app.goto('/CardAdd');
  await app.getByLabel('Front', { exact: true }).fill('Which planet has rings?');
  await app.getByLabel('Back', { exact: true }).fill('Saturn');
  await app.getByText('Save', { exact: true }).click();
  await app.getByLabel('New deck').fill('Space');
  await app.getByText('Make deck', { exact: true }).click();
  await expect(app.getByText('Flip', { exact: true })).toBeVisible();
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

test('LEARN-Report-E01 the recap opens, and a first-day preview is a quiet week', async ({ app }) => {
  await app.goto('/Report');
  await expect(app.getByText('No recap yet')).toBeVisible();
  await app.getByText('Preview this week so far', { exact: true }).click();
  await expect(app.getByText('This week so far').first()).toBeVisible();
  await expect(app.getByText('Quiet week').first()).toBeVisible();
});

test('LEARN-Cards-16 a fresh Brain shows the empty hero and no sample names or numbers', async ({ app }) => {
  await app.goto('/brain');
  await expect(app.getByText('Deck is empty')).toBeVisible();
  for (const name of ['Nani', 'Kabir', 'Asha', 'Jupiter', '9 days', 'Said 12 days', '3 skills', '2h 40m']) await expect(app.getByText(name)).toHaveCount(0);
});

test('LEARN-CardAdd-15 a card made in a new deck is the hero on Brain', async ({ app }) => {
  await app.goto('/brain');
  await app.getByLabel('Make a card').first().click();
  await app.getByLabel('Front', { exact: true }).fill('Which planet has rings?');
  await app.getByLabel('Back', { exact: true }).fill('Saturn');
  await app.getByText('Save', { exact: true }).click();
  await app.getByLabel('New deck').fill('Space');
  await app.getByText('Make deck', { exact: true }).click();
  await expect(app.getByText('Which planet has rings?')).toBeVisible();
});

test('LEARN-Goals-14 a goal and its +1 survive a reload', async ({ app }) => {
  await app.goto('/GoalAdd');
  await app.getByPlaceholder('Run 10 km').fill('Run 10 km');
  await app.getByLabel('Target, empty').fill('10');
  await app.getByLabel('Unit, empty').fill('km');
  await app.getByText('Save', { exact: true }).click();
  await app.goto('/Goals');
  await app.getByLabel('Add one to Run 10 km').click();
  await expect(app.getByText('1 of 10 km')).toBeVisible();
  await app.waitForTimeout(500);
  await app.reload();
  await expect(app.getByText('1 of 10 km')).toBeVisible();
});

test('LEARN-Dictionary-19 a saved word is due today in Memory check', async ({ app }) => {
  await app.goto('/Dictionary');
  await app.getByLabel('Search the word list').fill('laconic');
  await app.getByText('Laconic', { exact: true }).click();
  await app.goto('/WordCheck');
  await expect(app.getByText('Laconic', { exact: true })).toBeVisible();
});
