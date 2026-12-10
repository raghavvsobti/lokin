import { expect, test } from './fixtures';

const item = {
  id: 'm1', title: 'Calm', titleLocked: false, text: 'I am calm', mode: 'Read', slots: [{ id: 's1', minutes: 13 * 60 }],
  recordingId: null, goalId: null, since: '2020-01-01', countsFrom: '2020-01-01', pausedAt: null, cameTrueAt: null, createdAt: 1, updatedAt: 1, deletedAt: null,
};

test('GROW-ManifestSession-20 a Read session that is finished is still done after a reload', async ({ app }) => {
  // Written once, so a reload keeps what the app saved in between.
  await app.addInitScript((state) => {
    if (!localStorage.getItem('lokin.manifest')) localStorage.setItem('lokin.manifest', JSON.stringify({ state, version: 2 }));
  }, { items: [item], recordings: [], pictures: [], marks: [], cameTrue: [], lit: [] });
  await app.goto('/ManifestSession?id=m1&slotId=s1');
  await expect(app.getByLabel('Read it to finish')).toBeVisible();
  await app.getByLabel('I read it').click();
  await app.getByLabel(/^Mark 1:00 pm done$/).click();
  await expect(app.getByLabel(/^Done\. Flame lit/)).toBeVisible();
  await app.reload();
  await expect(app.getByLabel(/^Done\. Flame lit/)).toBeVisible();
  await app.goto('/Manifest');
  await expect(app.getByText(/^Lit today/)).toBeVisible();
});
