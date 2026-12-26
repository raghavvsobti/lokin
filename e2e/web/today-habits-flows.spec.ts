import type { Page } from '@playwright/test';
import { expect, test, onWeekday } from './fixtures';

test.beforeEach(({ page }) => onWeekday(page));

/** Sample data on, Today open on the artboard numbers. */
async function demo(page: Page) {
  await page.goto('/');
  await page.getByText('Try with sample data').click();
  await expect(page.getByRole('link', { name: /^Streak, 24 days/ })).toBeVisible({ timeout: 15_000 });
}

test('TODAY-Streak-34 the Streak screen shows the same number as the chip on Main', async ({ page }) => {
  test.slow();
  await demo(page);
  const chip = page.getByRole('link', { name: /^Streak, \d+ days?, / });
  const n = /^Streak, (\d+) day/.exec((await chip.getAttribute('aria-label')) ?? '')![1];
  await chip.click();
  await expect(page.getByLabel(new RegExp(`^${n} day streak, since `))).toBeVisible();
  await expect(page.getByText('On fire')).toBeVisible();
});

test('TODAY-Modes-10 picking Sick pauses the habits and Main says so', async ({ page }) => {
  test.slow();
  await demo(page);
  await page.getByRole('link', { name: 'Day mode, Normal day' }).click();
  await page.getByText('Sick', { exact: true }).click();
  await expect(page.getByText(/^Pause 5 habits /)).toBeVisible();
  await page.getByText('Pause', { exact: true }).click();
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Day mode, Sick day' })).toBeVisible();
  await expect(page.getByText('Sick day. Habits are paused.')).toBeVisible();
  // The run behind today is kept: 24 counted today's lit day, a paused day is rest, so 23 stay and nothing breaks.
  await expect(page.getByRole('link', { name: 'Streak, 23 days, not lit' })).toBeVisible();
});

test('TODAY-Habit-12 a habit opened from the Streak strip shows the number the strip showed', async ({ page }) => {
  test.slow();
  await demo(page);
  await page.getByRole('link', { name: /^Streak, 24 days/ }).click();
  const wake = page.getByRole('link', { name: /^Wake up, \d+ days?$/ });
  const n = /, (\d+) day/.exec((await wake.getAttribute('aria-label')) ?? '')![1];
  await wake.click();
  await expect(page.getByText('days now')).toBeVisible();
  await expect(page.getByText('days now').locator('xpath=..')).toContainText(n);
  await expect(page).toHaveURL(/Habit/);
});

test('TODAY-Brief-32 the night Brief reads the numbers of the sample day', async ({ page }) => {
  test.slow();
  await demo(page);
  const chip = page.getByRole('link', { name: /^Streak, \d+ days?, / });
  const label = (await chip.getAttribute('aria-label')) ?? '';
  const n = /^Streak, (\d+) day/.exec(label)![1];
  const lit = label.endsWith(', lit');
  const counter = (await page.getByRole('link', { name: / of \d+ done, open routine$/ }).getAttribute('aria-label')) ?? '';
  const [, done, planned] = /^(\d+) of (\d+) done/.exec(counter)!;
  await page.goto('/Brief');
  await page.getByText('Night', { exact: true }).click();
  await expect(page.getByText('Log off')).toBeVisible();
  if (lit) await expect(page.getByText(`Streak is lit. ${n} days strong.`)).toBeVisible();
  else await expect(page.getByText(/^Streak is not lit yet/)).toBeVisible();
  await expect(page.getByText(`${done} of ${planned} done`).first()).toBeVisible();
});

test('TODAY-Routine-09 dragging a row in The grind reorders it, and Main stays in time order', async ({ page }) => {
  test.slow();
  await demo(page);
  const names = async () => (await page.getByRole('button', { name: /, .*, \d+:\d\d (am|pm)$/ }).evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') ?? '').split(',')[0])));
  const mainOrder = async () => (await page.getByRole('checkbox').evaluateAll((els) => els.map((e) => (e.getAttribute('aria-label') ?? '').split(',')[0])));
  const mainBefore = await mainOrder();
  await page.goto('/Routine');
  await expect(page.getByText('The grind').first()).toBeVisible();
  // The grind opens as a timeline. Reorder switches to the list that drags.
  await page.getByRole('button', { name: 'Reorder' }).click();
  const before = await names();
  expect(before.length).toBeGreaterThan(2);
  // Hold the first row, then drag it below the second.
  const first = page.getByRole('button', { name: new RegExp(`^${before[0]},`) });
  const box = (await first.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await page.mouse.up();
  await expect(page.getByText('Done', { exact: true })).toBeVisible();
  const grip = page.getByLabel(new RegExp(`^${before[0]}, .*drag to reorder$`));
  const g = (await grip.boundingBox())!;
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2 + 40, { steps: 5 });
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2 + g.height * 1.3, { steps: 10 });
  await page.mouse.up();
  await page.getByText('Done', { exact: true }).click();
  await page.getByRole('button', { name: 'Reorder' }).click();
  const after = await names();
  expect(after).not.toEqual(before);
  expect(after.slice().sort()).toEqual(before.slice().sort());
  expect(after[1]).toBe(before[0]);
  await page.goto('/');
  await expect(page.getByRole('link', { name: /^Streak, 24 days/ })).toBeVisible({ timeout: 15_000 });
  expect(await mainOrder()).toEqual(mainBefore);
});
