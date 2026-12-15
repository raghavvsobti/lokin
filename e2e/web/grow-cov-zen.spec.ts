import { Buffer } from 'node:buffer';
import type { Page } from '@playwright/test';
import { expect, saved, test } from './fixtures';

/** A silent mono WAV, long enough to pass the length rules and to play for a few seconds. */
function wav(secs: number): Buffer {
  const rate = 8000;
  const n = rate * secs;
  const b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28);
  b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Zen data written once, so a reload keeps what the app saved in between. */
async function seedZen(page: Page, secsToday: number) {
  const day = today();
  const state = {
    sessions: [], baseGoalMin: 10, goalHistory: [], reminderMin: null, lastPlayedId: null,
    log: secsToday > 0 ? [{ id: day, day, secs: secsToday, createdAt: 1, updatedAt: 1, deletedAt: null }] : [],
  };
  await page.addInitScript((s) => {
    if (!localStorage.getItem('lokin.zen')) localStorage.setItem('lokin.zen', JSON.stringify({ state: s, version: 2 }));
  }, state);
}

async function addSession(page: Page) {
  await page.goto('/MeditateAdd');
  const chooser = page.waitForEvent('filechooser');
  await page.getByText('Pick', { exact: true }).click();
  await (await chooser).setFiles({ name: 'morning-calm.wav', mimeType: 'audio/wav', buffer: wav(30) });
  await expect(page.getByLabel('Name')).toHaveValue('Morning calm');
  await expect(page.getByText(/^0:30/)).toBeVisible({ timeout: 15_000 });
  await page.getByText('Save', { exact: true }).click();
  await expect(page.getByText('Morning calm').first()).toBeVisible();
}

const logSecs = (page: Page) => page.evaluate((day) => {
  const raw = localStorage.getItem('lokin.zen');
  const log = (JSON.parse(raw ?? '{"state":{"log":[]}}').state.log ?? []) as { day: string; secs: number }[];
  return log.find((l) => l.day === day)?.secs ?? 0;
}, today());

test('GROW-MeditatePlay-22 playing a session for a few seconds moves the time and credits the seconds', async ({ app }) => {
  await seedZen(app, 0);
  await addSession(app);
  await app.getByLabel(/^Morning calm, /).click();
  await expect(app.getByLabel('Pause')).toBeVisible({ timeout: 15_000 });
  await app.waitForTimeout(4500);
  await app.getByLabel('Pause').click();
  await expect(app.getByLabel('Play')).toBeVisible();
  // The seek bar says where playback is, for screen readers: "4 seconds of 30 seconds".
  const seek = app.getByLabel('Seek');
  const spoken = (await seek.getAttribute('aria-valuetext')) ?? (await seek.getAttribute('aria-label'));
  expect(spoken).not.toMatch(/^0 seconds/);
  await expect.poll(() => logSecs(app)).toBeGreaterThanOrEqual(3);
});

test('GROW-Meditate-20 a session played to the goal lights the streak, and the streak and list stay after a reload', async ({ app }) => {
  // 596 of the 600 seconds are already in, so a few seconds of real listening reach the 10 minute goal.
  await seedZen(app, 596);
  await addSession(app);
  await saved(app, 'zen', 'Morning calm');
  await app.goto('/Meditate');
  await expect(app.getByText('0 days')).toBeVisible();
  await app.getByLabel(/^Morning calm, /).click();
  await expect(app.getByLabel('Pause')).toBeVisible({ timeout: 15_000 });
  await app.waitForTimeout(6500);
  await app.getByLabel('Pause').click();
  await expect(app.getByText(/^Goal done\. Streak 1 day$/)).toBeVisible();
  await expect.poll(() => logSecs(app), { timeout: 10_000 }).toBeGreaterThanOrEqual(600);
  await app.goto('/Meditate');
  await expect(app.getByText('1 day', { exact: true })).toBeVisible();
  await app.reload();
  await expect(app.getByText('1 day', { exact: true })).toBeVisible();
  await expect(app.getByText('Morning calm').first()).toBeVisible();
});
