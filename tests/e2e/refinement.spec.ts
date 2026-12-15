import { test, expect } from './fixture';
import { addTrack, loadExample, projectMenu, stubAudio, trackMenu } from './helpers';
import { readFile } from 'node:fs/promises';
test.beforeEach(async ({ page }) => {
  await stubAudio(page);
  await page.goto('/');
});
for (const colorScheme of ['light', 'dark'] as const) {
  test(
    'GUI-R01/R02/R03/R04/R05: drum headings, sample states and themed scrolling in ' + colorScheme,
    async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await addTrack(page, 'Drum Kit');
      await expect(page.getByText('Drum type', { exact: true })).toBeVisible();
      const sample = page.locator('.sample-heading .sample-help');
      await sample.focus();
      await expect(page.getByRole('tooltip')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('tooltip')).toBeHidden();
      await expect(sample).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('tooltip')).toBeVisible();
      await expect(sample).toHaveAccessibleDescription(/sound variation/);
      await page.getByRole('button', { name: 'Kick step 1', exact: true }).focus();
      const numbers = page.locator('.drum-grid .ruler span');
      await expect(numbers).toHaveCount(16);
      expect(await numbers.first().evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(
        12,
      );
      expect(
        await page
          .locator('.beat-labels span')
          .first()
          .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
      ).toBeGreaterThanOrEqual(13);
      expect(await page.locator('.grid-scroll').evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe('thin');
      await expect(page.getByText('Single sound', { exact: true })).toBeVisible();
      await expect(page.getByRole('group', { name: 'Closed hi-hat sample', exact: true })).toHaveCount(0);
      await page.getByRole('button', { name: 'Kick sample up', exact: true }).click();
      await expect(page.getByRole('group', { name: 'Kick sample', exact: true })).toContainText('2');
      await page.getByRole('combobox', { name: 'Drums kit', exact: true }).selectOption('AJKPercusyn');
      await expect(page.getByRole('button', { name: 'Closed hi-hat step 1', exact: true })).toBeDisabled();
      await expect(page.getByText('not in kit', { exact: true }).first()).toBeVisible();
    },
  );
}
test('GUI-R06: desktop grid and section lane fit without phantom scroll ranges, including playback', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.reload();
  await loadExample(page);
  await page.getByRole('button', { name: 'Pocket drums', exact: true }).click();
  const fit = async (sel: string) =>
    page.locator(sel).evaluate((el) => ({ w: el.scrollWidth - el.clientWidth, h: el.scrollHeight - el.clientHeight }));
  expect((await fit('.grid-scroll')).w).toBe(0);
  expect((await fit('.song-lane')).h).toBe(0);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByTestId('song-playhead')).toBeVisible();
  expect((await fit('.song-lane')).h).toBe(0);
});
test('GUI-R06: real overflow remains reachable in a narrow drum grid and long arrangement', async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 900 });
  await page.reload();
  await addTrack(page, 'Drum Kit');
  const grid = page.locator('.grid-scroll');
  expect(await grid.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(100);
  await page.getByRole('button', { name: 'Kick step 16', exact: true }).click();
  expect(await grid.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: 'Kick step 16', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const add = page.getByRole('combobox', { name: 'Add section', exact: true });
  for (let i = 0; i < 8; i++) await add.selectOption('new');
  const lane = page.locator('.song-lane');
  expect(await lane.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(100);
  await lane.locator('button').last().focus();
  expect(await lane.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  expect(await lane.evaluate((el) => el.scrollHeight - el.clientHeight)).toBe(0);
});
test('GUI-R07/R08: full lavender collapsed code control expands and Escape returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 900 });
  await page.reload();
  await expect(page.getByRole('link', { name: 'Workspace', exact: true })).toHaveCount(0);
  const toggle = page.getByRole('button', { name: 'Show code', exact: true });
  await expect(toggle).toContainText('Strudel code');
  expect(await toggle.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThanOrEqual(40);
  expect(await page.locator('.code-panel.collapsed').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    'rgb(182, 154, 250)',
  );
  await toggle.getByText('Strudel code', { exact: true }).click();
  await expect(page.getByTestId('generated-code')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
});
test('GUI-R09/R10: toolbar reset preserves cancellation and history and derives the track count', async ({ page }) => {
  const count = page.getByRole('status', { name: 'Track count', exact: true });
  await expect(count).toHaveText('0 tracks');
  const clear = page
    .getByRole('region', { name: 'Playback controls' })
    .getByRole('button', { name: 'Clear workspace', exact: true });
  await expect(clear).toBeDisabled();
  await addTrack(page, 'Drum Kit');
  await expect(count).toHaveText('1 track');
  await projectMenu(page);
  await expect(
    page.getByRole('group', { name: 'Project actions options' }).getByRole('button', { name: /Clear workspace/ }),
  ).toHaveCount(0);
  await page.keyboard.press('Escape');
  await clear.click();
  await page.keyboard.press('Escape');
  await expect(clear).toBeFocused();
  await expect(count).toHaveText('1 track');
  await trackMenu(page, 'Drums');
  await page.getByRole('button', { name: 'Duplicate Drums', exact: true }).click();
  await expect(count).toHaveText('2 tracks');
  await clear.click();
  await page.getByRole('button', { name: 'Clear all', exact: true }).click();
  await expect(count).toHaveText('0 tracks');
  await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(count).toHaveText('2 tracks');
  await page.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(count).toHaveText('0 tracks');
  await expect(page.getByText('4/4', { exact: true })).toHaveCount(0);
});
test('GUI-R10: import, example replacement and deletion update the same count', async ({ page }) => {
  const count = page.getByRole('status', { name: 'Track count', exact: true });
  await loadExample(page);
  await expect(count).toHaveText('3 tracks');
  const download = page.waitForEvent('download');
  await projectMenu(page);
  await page.getByRole('button', { name: /^Export JSON/ }).click();
  const file = await download,
    bytes = await readFile((await file.path())!);
  await trackMenu(page, 'Warm bass');
  await page.getByRole('button', { name: 'Delete Warm bass', exact: true }).click();
  await expect(count).toHaveText('2 tracks');
  await page
    .getByLabel('Import composition file')
    .setInputFiles({ name: 'roundtrip.json', mimeType: 'application/json', buffer: bytes });
  await page.getByRole('button', { name: 'Open composition', exact: true }).click();
  await expect(count).toHaveText('3 tracks');
});
test('GUI-R11: options targets are large, centered and keyboard accessible across sound families', async ({ page }) => {
  for (const name of ['Drum Kit', 'Grand Piano', 'Synth Bass', 'Guitar', 'Saxophone', 'Marimba'])
    await addTrack(page, name);
  for (const button of await page.locator('.track-tools .menu-trigger').all()) {
    await button.scrollIntoViewIfNeeded();
    const size = (await button.boundingBox())!;
    expect(size.width).toBeGreaterThanOrEqual(44);
    expect(size.height).toBeGreaterThanOrEqual(44);
    await expect(button).toHaveAttribute('title', 'Track options');
    await button.click();
    const group = page.locator('.menu-popup');
    await expect(group).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(button).toBeFocused();
  }
});
for (const width of [400, 768, 1024, 1440]) {
  test('GUI-R09/R12/R13: readable headers and reachable toolbar at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.reload();
    await addTrack(page, 'Drum Kit');
    for (const text of [
      'Select a track to open its editor',
      'Mute / Solo apply to the whole song.',
      'Plays in this bar',
      'Sits out',
    ]) {
      const el = page.getByText(text, { exact: true });
      await expect(el).toBeVisible();
      expect(await el.evaluate((e) => parseFloat(getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(
        text.startsWith('Select') || text.startsWith('Mute') ? 13 : 14,
      );
    }
    await expect(page.getByRole('button', { name: 'Clear workspace', exact: true })).toBeVisible();
    await expect(page.getByRole('status', { name: 'Track count', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
  });
}
