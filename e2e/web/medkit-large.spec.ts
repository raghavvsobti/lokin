import { expect, seed, test } from './fixtures';
import { cabinet } from './medkit-samples';

// The Med kit with a full shelf, in a real browser at phone size.

test('GLOW-Medicine-70 the list runs behind the dock and its last row clears it', async ({ app }) => {
  await seed(app, { medicine: cabinet(100) });
  await app.goto('/Medicine');
  await expect(app.getByText('100 in your cabinet')).toBeVisible();
  const list = app.getByTestId('kit-list');
  const box = (await list.boundingBox())!;
  expect(box.y + box.height).toBeGreaterThan(840);
  // A windowed list grows as it scrolls, so keep going until the end stays put.
  await expect.poll(async () => list.evaluate((el) => { const was = el.scrollTop; el.scrollTop = el.scrollHeight; return el.scrollTop - was; }), { timeout: 15_000 }).toBe(0);
  const note = (await app.getByText('You copy the dose from the label', { exact: false }).boundingBox())!;
  const dock = (await app.getByTestId('tabbar').boundingBox())!;
  expect(note.y + note.height).toBeLessThan(dock.y);
});

test('GLOW-Medicine-71 search, a filter and a use each find the right ones among 100', async ({ app }) => {
  await seed(app, { medicine: cabinet(100) });
  await app.goto('/Medicine');
  await app.getByLabel('Search the Med kit').fill('paracet');
  await expect(app.getByText('2 of 100')).toBeVisible();
  await expect(app.getByText('Contains paracetamol', { exact: false })).toBeVisible();
  await app.getByLabel('Clear search').click();
  await app.getByLabel('Expired, 10').click();
  await expect(app.getByText('10 of 100')).toBeVisible();
  await app.getByText('Show all', { exact: true }).click();
  await app.getByLabel('Used for. Pick a use').click();
  await app.getByText('Allergy', { exact: true }).click();
  await expect(app.getByText('5 of 100')).toBeVisible();
});

test('GLOW-Medicine-72 a long name wraps and nothing is wider than the phone', async ({ app }) => {
  await seed(app, { medicine: cabinet(100) });
  await app.goto('/Medicine');
  await app.getByLabel('Search the Med kit').fill('very long name');
  await expect(app.getByText('printed across the whole front of the box', { exact: false })).toBeVisible();
  expect(await app.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
