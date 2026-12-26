import type { Page } from '@playwright/test';
import { expect, test, onWeekday } from './fixtures';

test.beforeEach(({ page }) => onWeekday(page));

async function demo(page: Page) {
  await page.goto('/');
  await page.getByText('Try with sample data').click();
  await expect(page.getByTestId('sky-top')).toBeVisible({ timeout: 15_000 });
}

test('SKY-20 a stop on the sky ticks, and the count follows', async ({ page }) => {
  test.slow();
  await demo(page);
  const stop = page.getByTestId('sky-top').getByRole('checkbox', { name: 'Read', exact: true });
  await expect(page.getByLabel('3 of 5 done, open routine')).toBeVisible();
  await stop.click();
  // Read reaches a run of 7 here, so the celebration covers the page: look for the count, not for sight of it.
  await expect(page.getByLabel('4 of 5 done, open routine')).toHaveCount(1);
});

test('SKY-21 Settings swaps Sky for Card, the ring shows the day so far, and a reload keeps the choice', async ({ page }) => {
  test.slow();
  await demo(page);
  await page.getByRole('button', { name: 'Profile and settings' }).click();
  await page.getByText('Card', { exact: true }).click();
  await page.waitForTimeout(800);
  await page.goto('/');
  await expect(page.getByTestId('day-ring-arc')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('sky-top')).toHaveCount(0);
});

test('SKY-22 on a desktop the arc carries the habits and nothing runs off the side', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1280, height: 800 });
  await demo(page);
  await expect(page.getByTestId('sky-top').getByRole('checkbox')).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Quick add' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
