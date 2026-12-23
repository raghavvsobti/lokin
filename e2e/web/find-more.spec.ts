import { expect, test } from './fixtures';

test('FIND-More-10 the More tab shows every place in a grid and a tile opens its screen', async ({ app }) => {
  await app.goto('/');
  await app.getByRole('tab', { name: /^More, tab/ }).filter({ visible: true }).first().click();
  await expect(app).toHaveURL(/\/more$/);
  await expect(app.getByText('Everything in Betterish, one tap away.')).toBeVisible();
  await app.getByRole('button', { name: /^Water, / }).filter({ visible: true }).first().click();
  await expect(app).toHaveURL(/\/Water$/);
});
