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

const unmatched = (page: Page) => page.getByText('Unmatched Route');
const ROHAN = '/Person?id=seed%3Asquad%3Arohan';

test('NAV-Links-01 the Calls row on Today opens Squad, not a missing page', async ({ page }) => {
  await sample(page);
  await page.getByRole('button', { name: /^Calls/ }).first().click();
  await expect(page).toHaveURL(/\/squad$/);
  await expect(unmatched(page)).toHaveCount(0);
});

test('NAV-Links-02 typed addresses by tab or canvas name, in any case, open the page; unknown ones say so', async ({ page }) => {
  await sample(page);
  for (const [typed, lands] of [['/People', /\/squad$/], ['/Squad', /\/squad$/], ['/Today', /\/$/], ['/GLOW', /\/glow$/], ['/person?id=seed%3Asquad%3Arohan', /\/Person\?id=seed%3Asquad%3Arohan$/]] as const) {
    await page.goto(typed);
    await expect(page).toHaveURL(lands);
    await expect(unmatched(page)).toHaveCount(0);
  }
  await page.goto('/NoSuchPage');
  await expect(page.getByText('This page isn\'t here.')).toBeVisible();
  await page.getByText('Open Today').click();
  await expect(page).toHaveURL(/\/$/);
});

test('NAV-Links-03 Squad to a person survives a reload, and Back returns to Squad with or without history', async ({ page }) => {
  await sample(page);
  await page.goto('/squad');
  await page.getByText('Rohan’s birthday').first().click();
  await expect(page).toHaveURL(/\/Person\?id=seed%3Asquad%3Arohan$/);
  await page.reload();
  await expect(page.getByText('Rohan Mehta').first()).toBeVisible();
  await page.getByText('Edit', { exact: true }).click();
  await expect(page).toHaveURL(/\/PersonAdd\?id=seed%3Asquad%3Arohan$/);
  await page.reload();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Rohan Mehta');
  await page.goto(ROHAN);
  await page.getByRole('link', { name: 'Back to Squad' }).first().click();
  await expect(page).toHaveURL(/\/squad$/);
});

test('NAV-Links-04 Phone call on the web leaves no blank tab and the person page keeps working', async ({ page, context }) => {
  await sample(page);
  await page.goto('/PersonAdd?id=seed%3Asquad%3Arohan&open=phone');
  await page.getByLabel('Phone number', { exact: true }).fill('+91 98123 45678');
  await page.getByText('Save', { exact: true }).click();
  await expect(page).toHaveURL(/\/squad$/);
  await page.goto(ROHAN);
  const tabs: string[] = [];
  context.on('page', (p) => tabs.push(p.url()));
  await page.getByRole('button', { name: 'Call', exact: true }).first().click();
  await page.getByRole('button', { name: 'Phone call', exact: true }).click();
  await expect(page).toHaveURL(/\/Person\?id=seed%3Asquad%3Arohan$/);
  // The page still answers taps: the call sheet opens again and lists the ways to call.
  await page.getByRole('button', { name: 'Call', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Phone call', exact: true })).toBeVisible();
  expect(tabs).toEqual([]);
});
