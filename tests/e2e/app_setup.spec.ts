import { expect, test } from './fixture';

test('app loads and shows generated Strudel code', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Strudel Sous' })).toBeVisible();
  await expect(page.getByTestId('generated-code')).toContainText('setcpm(');
});
