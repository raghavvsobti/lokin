import { expect, test, type Page } from '@playwright/test';

/** Start from the Login page with the sample data, the way a first visit to the web app can. */
async function sample(page: Page) {
  await page.goto('/');
  await page.getByText('Try with sample data').click();
  await expect(page.getByText('Pooja').first()).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(async () => JSON.parse((await page.evaluate(() => localStorage.getItem('lokin.settings'))) ?? '{}').state?.demo, { timeout: 5_000 })
    .toBe(true);
}

test('MAP-Globe-01 the web map draws, and the Earth button pulls back from the streets to the globe', async ({ page }) => {
  const broke: string[] = [];
  page.on('pageerror', (e) => broke.push(String(e)));
  await sample(page);
  await page.goto('/Map');
  // The sample data left off in Bandra, so the map opens on its streets. No pin until one is asked for.
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible({ timeout: 20_000 });
  const earth = page.getByRole('button', { name: 'See the whole Earth' });
  await expect(earth).toBeVisible();
  await expect(page.getByTestId('center-pin')).toHaveCount(0);
  await page.getByRole('button', { name: 'Drop a pin', exact: true }).click();
  await expect(page.getByTestId('center-pin')).toHaveCount(1);
  await earth.click();
  // On the globe there is nothing to pull back to and no pin to drop.
  await expect(earth).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByTestId('center-pin')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Drop a pin', exact: true })).toHaveCount(0);
  expect(broke).toEqual([]);
});

test('MAP-Globe-02 a first visit to the map opens on the whole Earth', async ({ page }) => {
  await sample(page);
  await page.evaluate(() => {
    const places = JSON.parse(localStorage.getItem('lokin.places')!);
    places.state.last = null;
    localStorage.setItem('lokin.places', JSON.stringify(places));
  });
  await page.goto('/Map');
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: 'See the whole Earth' })).toHaveCount(0);
  await expect(page.getByTestId('center-pin')).toHaveCount(0);
});

test('MAP-Globe-03 the search bar finds people as well as places', async ({ page }) => {
  await sample(page);
  await page.goto('/Map');
  await page.getByLabel('Search people or places').fill('roh');
  const hits = page.getByTestId('search-hits');
  await expect(hits.getByText('Rohan Mehta')).toBeVisible();
  await expect(hits.getByText('Search places for “roh”')).toBeVisible();
  await page.getByLabel('Search people or places').fill('');
  await expect(hits).toHaveCount(0);
});
