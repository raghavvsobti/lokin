import { expect, seed, signedIn, test } from './fixtures';

/** Reading, Goals and the recap, end to end on the web export. */

test('LEARN-Reading-15 a book, its page and the Update button survive a reload', async ({ app }) => {
  await app.goto('/GoalAdd?seg=Book');
  await app.getByPlaceholder('A book on running').fill('Born to Run');
  await app.getByLabel('Pages, empty').fill('280');
  await app.getByText('Save', { exact: true }).click();
  await app.goto('/Reading');
  await expect(app.getByText('Born to Run').first()).toBeVisible();
  await expect(app.getByText('Page 0 of 280')).toBeVisible();
  await app.getByText('Update page', { exact: true }).click();
  await app.getByLabel('Current page').fill('150');
  await app.getByText('Save page', { exact: true }).click();
  await expect(app.getByText('Page 150 of 280')).toBeVisible();
  await app.waitForTimeout(500);
  await app.reload();
  await expect(app.getByText('Page 150 of 280')).toBeVisible();
  await expect(app.getByLabel('Update page, currently 150 of 280')).toBeVisible();
});

const pad = (n: number) => String(n).padStart(2, '0');
const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/** The Monday to Sunday week the recap closed last, as the app picks it (weekly time 20:00). */
function lastWeek(now = new Date()): Date[] {
  let sunday = addDays(now, -now.getDay());
  if (new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate(), 20).getTime() > now.getTime()) sunday = addDays(sunday, -7);
  return Array.from({ length: 7 }, (_, i) => addDays(sunday, i - 6));
}

/** One habit that is scheduled every day, with ticks on the first `ticked` days of last week. */
async function seedWeek(page: Parameters<typeof seed>[0], ticked: number) {
  const week = lastWeek();
  const rec = { createdAt: 1, updatedAt: 1, deletedAt: null };
  const habit = { ...rec, id: 'pooja', name: 'Pooja', short: 'Pooja', time: 420, days: [true, true, true, true, true, true, true], pauseIn: [], counts: true, icon: 'Sun', order: 1, activeFrom: key(addDays(week[0]!, -30)), flameFrom: key(addDays(week[0]!, -30)), archivedAt: null };
  const ticks = week.slice(0, ticked).map((d, i) => ({ ...rec, id: `t${i}`, habitId: 'pooja', day: key(d), source: 'tap' }));
  await seed(page, {
    habits: { habits: [habit], archived: [], ticks, snapshots: [], celebrations: [], target: 1, settledThrough: '' },
    recap: { snapshots: [], prefs: { weeklyMin: 1200, monthlyMin: 540, hideNamesInCopy: null }, firstRunAt: 1 },
  });
}

for (const [ticked, pct] of [[4, 57], [5, 71]] as const) {
  test(`LEARN-Report-74 ${ticked} ticked days of 7 last week read ${pct} percent in the recap`, async ({ page }) => {
    await seed(page, signedIn);
    await seedWeek(page, ticked);
    await page.goto('/');
    // A recap nobody opened shows its own screen on launch. Open it, as a person would.
    const tile = page.getByLabel(`${pct} percent, habits`);
    const openRecap = page.getByText('Open recap', { exact: true }).last();
    await expect(openRecap).toBeVisible({ timeout: 15000 });
    await openRecap.click();
    await expect(tile).toBeVisible();
    await expect(page.getByText('Take care')).toBeVisible();
    await expect(page.getByText('No recap yet')).toHaveCount(0);
  });
}
