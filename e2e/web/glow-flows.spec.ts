import { expect, seed, test } from './fixtures';

test('GLOW-Health-01 a fresh install shows an empty Glow with no sample text', async ({ app }) => {
  await app.goto('/glow');
  await expect(app.getByText('Add your first medicine')).toBeVisible();
  for (const t of ['Dal, rice', 'Vitamin D', 'Kut Kings']) await expect(app.getByText(t)).toHaveCount(0);
});

test('GLOW-Water-26 a full bottle persists across a reload', async ({ app }) => {
  await app.goto('/Water');
  await app.getByLabel('Add Full bottle').click();
  await expect(app.getByText('1 L', { exact: true }).first()).toBeVisible();
  await app.waitForTimeout(800);
  await app.reload();
  await expect(app.getByText('1 L', { exact: true }).first()).toBeVisible();
});

test('GLOW-Health-20 water and a dose log with no network and no error', async ({ app }) => {
  await seed(app, { medicine: { meds: [{ id: 'm1', createdAt: 1, updatedAt: 1, deletedAt: null, name: 'Metformin', purpose: '', symptoms: [], ingredients: [], dose: '1 tablet', gapHours: null, gapText: '', maxDoses: null, maxDayText: '', food: 'Either', warnings: '', expiry: null, expiryPrecision: 'month', stock: null, unit: 'tablets', lowMark: 3, prescribed: false, course: null, when: '', remindTimes: [480], labelPhoto: null }], doses: [] } });
  await app.goto('/glow');
  // The web export loads route code on demand, so go offline once the screen is up.
  await expect(app.getByLabel('Take Metformin')).toBeVisible();
  await app.context().setOffline(true);
  await app.getByLabel('Add ¼ bottle').click();
  await app.getByLabel('Take Metformin').click();
  await expect(app.getByText(/^Taken /)).toBeVisible();
  await app.context().setOffline(false);
});

test('GLOW-Sips-28 one Coffee from Sips is 130 mg after a reload', async ({ app }) => {
  await app.goto('/Sips');
  await app.getByLabel('Log Coffee').click();
  await app.waitForTimeout(800);
  await app.reload();
  await expect(app.getByText(/130 mg/).first()).toBeVisible();
});

test('GLOW-Salon-01 Fresh cuts starts empty and Log a visit opens the form', async ({ app }) => {
  await app.goto('/Salon');
  await expect(app.getByText('Not yet')).toBeVisible();
  await expect(app.getByText('No visits yet.')).toBeVisible();
  await app.getByRole('button', { name: 'Log a visit', exact: true }).first().click();
  await expect(app).toHaveURL(/SalonAdd/);
});

test('GLOW-Medicine-01 the Med kit starts empty with Add medicine', async ({ app }) => {
  await app.goto('/Medicine');
  await expect(app.getByText('Cabinet is bare.')).toBeVisible();
  await expect(app.getByText('Add medicine').first()).toBeVisible();
});

test('GLOW-Sick-33 No on Fever with an empty cabinet asks for a pharmacist or doctor', async ({ app }) => {
  await app.goto('/Sick');
  await app.getByLabel('No, none of these').click();
  await expect(app.getByText('Nothing in your cabinet for this. Ask a pharmacist or doctor.')).toBeVisible();
});

test('GLOW-GymPlan-01 no plan yet, Pick a split opens the editor', async ({ app }) => {
  await app.goto('/GymPlan');
  await expect(app.getByText('No plan. No pressure.')).toBeVisible();
  await app.getByRole('button', { name: 'Pick a split', exact: true }).click();
  await expect(app).toHaveURL(/GymPlanEdit/);
});
