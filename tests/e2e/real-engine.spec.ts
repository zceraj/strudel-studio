import { expect, test } from './fixture';
import { addTrack, editor } from './helpers';

// The bundled Strudel engine is real. Empty external manifests isolate built-in synth execution
// from network/sample availability. This is still not a human listening test.
test.beforeEach(async ({ page }) => {
  await page.route(/raw\.githubusercontent\.com|strudel\.cc|codeberg\.org/, (route) =>
    route.fulfill({ contentType: 'application/json', body: '{}' }),
  );
  await page.goto('/');
});
test('C2/C4: real Strudel executes generated oscillator notes and held durations', async ({ page }) => {
  await addTrack(page, 'Pure Tone');
  await editor(page).getByRole('button', { name: 'C4 step 1', exact: true }).click();
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible({ timeout: 15000 });
  await expect(editor(page).locator('.cell.playing').first()).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
test('C2/C4: real Strudel executes generated chord voicings and arpeggios', async ({ page }) => {
  await addTrack(page, 'Pure Tone');
  await editor(page).getByRole('button', { name: 'Chords', exact: true }).click();
  await editor(page).getByRole('button', { name: /^Pop/ }).click();
  await editor(page).getByRole('combobox', { name: 'Play style' }).selectOption('arp');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible({ timeout: 15000 });
  await expect(page.getByTestId('song-playhead')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
});
