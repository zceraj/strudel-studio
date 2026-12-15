import { expect, test } from './fixture';
import { addTrack, stubAudio, projectMenu } from './helpers';

for (const colorScheme of ['light', 'dark'] as const) {
  test('I9/I10: named controls and keyboard composition in ' + colorScheme + ' theme', async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await stubAudio(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Dismiss guide' }).click();
    await addTrack(page, 'Drum Kit');
    const kick = page.getByRole('button', { name: 'Kick step 1', exact: true });
    await kick.focus();
    await page.keyboard.press('Space');
    await expect(kick).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Space');
    await expect(kick).toHaveAttribute('aria-pressed', 'false');
    for (const button of await page.getByRole('button').all()) await expect(button).toHaveAccessibleName(/.+/);
    await projectMenu(page);
    await page.getByRole('button', { name: /^Load example/ }).click();
    const cancel = page.getByRole('dialog').getByRole('button', { name: 'Cancel' });
    await expect(cancel).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Load example', exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(cancel).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Project actions' })).toBeFocused();
  });
}
