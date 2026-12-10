import { Buffer } from 'node:buffer';
import { expect, test } from './fixtures';

/** A 12 second silent mono WAV, small enough to ship in a test and long enough to pass the length rules. */
function wav(secs: number): Buffer {
  const rate = 8000;
  const n = rate * secs;
  const b = Buffer.alloc(44 + n, 128);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVE', 8); b.write('fmt ', 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28);
  b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  return b;
}

/** A 2x2 PNG. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP8z8Dwn4GBgYEJRAAAQ0AEAd6qJiUAAAAASUVORK5CYII=', 'base64');

test('GROW-Grow-20 a skill and its practice survive a reload', async ({ app }) => {
  await app.goto('/Grow');
  await expect(app.getByText('No skills yet')).toBeVisible();
  await app.getByLabel('Add skill').click();
  await app.getByLabel('Skill name').fill('Guitar');
  await app.getByLabel('Hours to reach').fill('10');
  await app.getByText('Save', { exact: true }).click();
  await app.getByLabel(/^Log practice for Guitar/).click();
  await app.getByText('30 min', { exact: true }).click();
  await app.getByText('Log practice', { exact: true }).last().click();
  await expect(app.getByText('0.5 of 10 hours')).toBeVisible();
  await app.reload();
  await expect(app.getByText('0.5 of 10 hours')).toBeVisible();
});

test('GROW-Manifest-22 a manifestation is written, shown on Manifest and kept after a reload', async ({ app }) => {
  await app.goto('/Manifest');
  await expect(app.getByText('Write the first one')).toBeVisible();
  await app.getByText('New manifestation', { exact: true }).click();
  await app.getByLabel('I am').fill('I am calm and ready for what I want');
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('Calm and ready for what I want').first()).toBeVisible();
  await app.reload();
  await expect(app.getByText('Calm and ready for what I want').first()).toBeVisible();
});

test('GROW-VisionBoard-26 a picture added through the file input is there after a reload', async ({ app }) => {
  await app.goto('/VisionBoard');
  await expect(app.getByText('No pictures yet')).toBeVisible();
  const chooser = app.waitForEvent('filechooser');
  await app.getByLabel('Add pictures').click();
  await (await chooser).setFiles({ name: 'dream.png', mimeType: 'image/png', buffer: PNG });
  await app.getByLabel('What is this dream?').fill('Beach');
  await app.getByText('Add', { exact: true }).click();
  await expect(app.getByLabel(/^Beach, /)).toBeVisible();
  await app.reload();
  await expect(app.getByLabel(/^Beach, /)).toBeVisible();
  await expect(app.getByText('1 picture. Look at it every morning')).toBeVisible();
});

test('GROW-MeditateAdd-20 a session added from a file is in the list after a reload', async ({ app }) => {
  await app.goto('/Meditate');
  await app.getByText('Add a session', { exact: true }).first().click();
  const chooser = app.waitForEvent('filechooser');
  await app.getByText('Pick', { exact: true }).click();
  await (await chooser).setFiles({ name: 'morning-calm.wav', mimeType: 'audio/wav', buffer: wav(12) });
  await expect(app.getByLabel('Name')).toHaveValue('Morning calm');
  await expect(app.getByText(/^0:12/)).toBeVisible({ timeout: 15_000 });
  await app.getByText('Save', { exact: true }).click();
  await expect(app.getByText('Morning calm').first()).toBeVisible();
  await expect(app).toHaveURL(/\/Meditate$/);
  await app.reload();
  await expect(app.getByText('Morning calm')).toBeVisible();
  await expect(app.getByText('0 days')).toBeVisible();
});
