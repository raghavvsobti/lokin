import type { Page } from '@playwright/test';
import { expect, seed, test } from './fixtures';

const T0 = Date.now();
const note = (id: string, title: string, extra: Record<string, unknown> = {}) => ({
  id, title, folderId: null, tags: [], pinned: false, locked: false, sharedWith: [], doneToBottom: false, binnedAt: null, taskId: null,
  blocks: [{ id: `${id}-b`, type: 'text', text: `${title} body`, style: 'Body', marks: [] }],
  createdAt: T0, updatedAt: T0, deletedAt: null, ...extra,
});

/** Let the 500 ms editor save and the 300 ms storage write finish. */
const settle = (page: Page) => page.waitForTimeout(1200);

test('SQUAD-Notes-16 a new note typed and left shows in Notes and is found by "hell"', async ({ app }) => {
  await app.goto('/Notes');
  await app.getByText('New note', { exact: true }).first().click();
  await app.getByLabel('Note text').first().fill('Hello');
  await settle(app);
  await app.getByLabel('Back to All notes').click();
  await settle(app);
  await app.goto('/Notes');
  await app.getByLabel('Search notes and tags').fill('hell');
  await expect(app.getByText('Hello').first()).toBeVisible();
  await expect(app.getByText('No notes match.')).toHaveCount(0);
});

test('SQUAD-NoteEdit-39 a note with a ticked checklist, a tag and a new folder shows in Notes', async ({ app }) => {
  await app.goto('/Notes');
  await app.getByText('New note', { exact: true }).first().click();
  await app.getByLabel('Title').fill('Packing');
  await app.getByLabel('Checklist', { exact: true }).click();
  await app.getByLabel('Checklist item', { exact: true }).fill('Passport');
  await app.getByLabel('Checklist item, not ticked').click();
  await expect(app.getByLabel('Checklist item, ticked')).toBeVisible();
  await app.getByLabel('Share and more').click();
  await app.getByText('Add tag', { exact: true }).click();
  await app.getByLabel('New tag').fill('trip');
  await app.getByText('Add', { exact: true }).click();
  await app.getByLabel('Share and more').click();
  await app.getByText('Move', { exact: true }).click();
  await app.getByRole('textbox', { name: 'New folder' }).fill('Trips');
  await app.getByText('Add', { exact: true }).click();
  await settle(app);
  await app.getByLabel('Back to All notes').click();
  await settle(app);
  await app.goto('/Notes');
  await expect(app.getByLabel('Trips, 1 note')).toBeVisible();
  await expect(app.getByLabel('#trip')).toBeVisible();
});

test('SQUAD-NoteList-19 a note moved to the bin comes back with Restore', async ({ page }) => {
  await seed(page, {
    settings: { mode: 'local', onboarded: true, signedIn: true, appLock: false, name: 'Test', tourSeen: true },
    notes: { notes: [note('a', 'Alpha'), note('b', 'Beta')], folders: [], attachments: [], sketches: [], view: 'List', sorts: {} },
  });
  await page.goto('/NoteList');
  const row = page.getByLabel(/^Alpha, /);
  await row.hover();
  await page.mouse.down();
  await page.waitForTimeout(800);
  await page.mouse.up();
  await page.getByText('Move to bin', { exact: true }).click();
  await expect(page.getByLabel(/^Alpha, /)).toHaveCount(0);
  await settle(page);
  await page.getByLabel('Back to Notes').click();
  await page.getByText('Recently deleted').click();
  await page.getByLabel(/^Alpha, /).click();
  await page.getByText('Restore', { exact: true }).click();
  await settle(page);
  await page.getByLabel('Back to All notes').click();
  await page.getByLabel('Back to Notes').click();
  await page.getByLabel(/^All notes, /).click();
  await expect(page.getByLabel(/^Alpha, /)).toBeVisible();
  await expect(page.getByLabel(/^Beta, /)).toBeVisible();
});

test('SQUAD-NoteDraw-13 a line drawn with the pointer makes a sketch block in the note', async ({ app }) => {
  await app.goto('/NoteDraw');
  const canvas = app.getByLabel('Drawing canvas');
  const box = (await canvas.boundingBox())!;
  await app.mouse.move(box.x + 60, box.y + 80);
  await app.mouse.down();
  for (let i = 1; i <= 8; i++) await app.mouse.move(box.x + 60 + i * 20, box.y + 80 + i * 10);
  await app.mouse.up();
  await settle(app);
  await app.getByLabel(/^Back to /).first().click();
  await app.getByLabel(/^All notes, /).click();
  await app.getByLabel(/^Sketch, /).first().click();
  await expect(app.getByLabel('Open sketch')).toBeVisible();
});
