import { expect, test } from './fixture';
import { readFile } from 'node:fs/promises';
import { addTrack, generatedCode, loadExample, stubAudio, projectMenu, trackMenu } from './helpers';

test.beforeEach(async ({ page }) => {
  await stubAudio(page);
  await page.goto('/');
});
test('F5: first-use guidance can finish, stays dismissed after reload, and reopens from Help', async ({ page }) => {
  const guide = page.getByRole('region', { name: 'Getting started' });
  await expect(guide).toBeVisible();
  for (let i = 0; i < 4; i++) await guide.getByRole('button', { name: 'Next tip' }).click();
  await guide.getByRole('button', { name: 'Finish guide' }).click();
  await page.reload();
  await expect(guide).toHaveCount(0);
  await page.getByRole('button', { name: 'Help / getting started' }).click();
  await expect(guide).toBeVisible();
});
test('F14/F16/D1/D2: Save draft restores a composition after reload', async ({ page }) => {
  await loadExample(page);
  const code = await generatedCode(page).textContent();
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByRole('status', { name: 'Draft status' })).toContainText('Draft saved');
  await page.reload();
  await expect(page.getByTestId('track')).toHaveCount(3);
  await expect(generatedCode(page)).toHaveText(code!);
});
test('F21/N1: exported JSON is editable, can be imported, and code export matches the preview', async ({ page }) => {
  await loadExample(page);
  const code = (await generatedCode(page).textContent())!.trimEnd();
  const jsonDownload = page.waitForEvent('download');
  await projectMenu(page);
  await page.getByRole('button', { name: /^Export JSON/ }).click();
  const json = await jsonDownload;
  const bytes = await readFile((await json.path())!);
  expect(JSON.parse(bytes.toString()).project.tracks).toHaveLength(3);
  await page
    .getByLabel('Import composition file')
    .setInputFiles({ name: 'round-trip.json', mimeType: 'application/json', buffer: bytes });
  const confirm = page.getByRole('dialog', { name: 'Open imported composition?' });
  await confirm.getByRole('button', { name: 'Open composition' }).click();
  await expect(generatedCode(page)).toContainText(code);
  const codeDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download code' }).click();
  const downloaded = await codeDownload;
  expect((await readFile((await downloaded.path())!, 'utf8')).trimEnd()).toBe(code);
});
test('N1/C5: invalid import keeps the current composition and provides an error', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  await page
    .getByLabel('Import composition file')
    .setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"version":999}') });
  await expect(page.getByRole('alert')).toContainText('Import failed');
  await expect(page.getByTestId('track')).toHaveCount(1);
});
test('F21: Copy code writes the exact program to the clipboard', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await loadExample(page);
  const code = (await generatedCode(page).textContent())!.trimEnd();
  await page.getByRole('button', { name: 'Copy code', exact: true }).click();
  // Windows' native clipboard can normalize LF to CRLF. Preserve every other character.
  await expect
    .poll(() => page.evaluate(async () => (await navigator.clipboard.readText()).replace(/\r\n/g, '\n')))
    .toBe(code);
});
test('N4: cancelling example replacement, deleting, and undoing preserve work', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  await projectMenu(page);
  await page.getByRole('button', { name: /^Load example/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByTestId('track')).toHaveCount(1);
  await trackMenu(page, 'Drums');
  await page.getByRole('button', { name: 'Delete Drums' }).click();
  await expect(page.getByTestId('track')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(page.getByTestId('track')).toHaveCount(1);
});
