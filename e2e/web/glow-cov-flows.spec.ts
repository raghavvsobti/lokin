import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** Write a store before the app boots, only when it is not there yet, so a reload keeps what the app saved. */
async function seedOnce(page: Page, stores: Record<string, Record<string, unknown>>) {
  await page.addInitScript((list: [string, Record<string, unknown>][]) => {
    for (const [name, state] of list) if (localStorage.getItem(`lokin.${name}`) === null) localStorage.setItem(`lokin.${name}`, JSON.stringify({ state, version: 2 }));
  }, Object.entries(stores));
}
const SIGNED_IN = { mode: 'local', onboarded: true, signedIn: true, appLock: false, name: 'Test', tourSeen: true };

const plan = (types: string[], ex: Record<string, string[]>) => types.map((type) => ({ type, exercises: ex[type] ?? [] }));

test('GLOW-GymDay-21 with a 3 day plan, two sets ticked and Finish, GymPlan reads "1 of 3 this week"', async ({ page: app }) => {
  await seedOnce(app, {
    settings: SIGNED_IN,
    gym: {
      split: 'PPL',
      days: plan(['Push', 'Pull', 'Legs', 'Rest', 'Rest', 'Rest', 'Rest'], { Push: ['bench-press', 'shoulder-press'], Pull: ['lat-pulldown'], Legs: ['squat'] }),
      cfg: {}, defaultRestSec: 90, units: 'kg', alarmId: null, sessions: [],
    },
  });
  await app.goto('/GymPlan');
  await expect(app.getByText('0 of 3')).toBeVisible();
  await app.goto('/GymDay?day=0');
  await app.getByLabel(/^Bench press, set 1 of 3, .*not done$/).click();
  await app.getByLabel(/^Bench press, set 2 of 3, .*not done$/).click();
  await expect(app.getByText('2 of 6 sets done')).toBeVisible();
  await app.getByRole('button', { name: 'Finish' }).click();
  await expect(app.getByText(/^Workout saved\./)).toBeVisible();
  await app.waitForTimeout(800);
  await app.goto('/GymPlan');
  await expect(app.getByText('1 of 3')).toBeVisible();
  await expect(app.getByText('this week')).toBeVisible();
});

const EMPTY: [string, string][] = [
  ['/Medicine', 'Cabinet is bare.'],
  ['/Salon', 'No visits yet.'],
  ['/GymPlan', 'No plan. No pressure.'],
  ['/glow', 'Add your first medicine'],
];

async function sampleSwitch(page: Page) {
  await page.goto('/Settings');
  await page.getByRole('button', { name: /^Sample data Fake people/ }).click();
}

test('GLOW-X-07 with the sample data switch on, the six Glow stores show the artboard sample data', async ({ page: app }) => {
  test.slow();
  await seedOnce(app, { settings: SIGNED_IN });
  await sampleSwitch(app);
  await expect(app.getByText('On', { exact: true }).first()).toBeVisible();
  await app.waitForTimeout(1200);
  const SAMPLE: [string, string | RegExp][] = [
    ['/Medicine', 'Paracetamol'],
    ['/Salon', 'Kut Kings'],
    ['/Body', 'Rest and steam helped'],
    ['/Sips', 'Masala chai'],
    ['/Water', '1.25 L'],
    ['/GymPlan', /(Push|Pull|Legs|Rest|Upper|Lower|Full body) day/],
  ];
  for (const [path, text] of SAMPLE) {
    await app.goto(path);
    await expect(app.getByText(text).first(), path).toBeVisible({ timeout: 15_000 });
  }
});

test('GLOW-X-08 with the sample data switch turned off and confirmed, all six Glow stores are empty', async ({ page: app }) => {
  test.slow();
  await seedOnce(app, { settings: SIGNED_IN });
  await sampleSwitch(app);
  await expect(app.getByText('On', { exact: true }).first()).toBeVisible();
  await app.waitForTimeout(1200);
  await app.goto('/Settings');
  await app.getByRole('button', { name: /^Sample data Fake people/ }).click();
  await expect(app.getByText('Remove sample data?')).toBeVisible();
  await app.getByRole('button', { name: 'Remove sample data' }).click();
  await app.waitForTimeout(1200);
  for (const [path, text] of EMPTY) {
    await app.goto(path);
    await expect(app.getByText(text).first(), path).toBeVisible({ timeout: 15_000 });
  }
  await app.goto('/Sips');
  for (const t of ['Masala chai', 'Filter kaapi', 'Flat white']) await expect(app.getByText(t)).toHaveCount(0);
  await app.goto('/Water');
  await expect(app.getByText('1.25 L')).toHaveCount(0);
  await app.goto('/Body');
  await expect(app.getByText('Rest and steam helped')).toHaveCount(0);
  await app.goto('/glow');
  for (const t of ['Dal, rice', 'Vitamin D', 'Kut Kings']) await expect(app.getByText(t)).toHaveCount(0);
});
