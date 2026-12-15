import { test, expect } from './fixture';
import { addTrack, stubAudio, trackMenu } from './helpers';

test.beforeEach(async ({ page }) => {
  await stubAudio(page);
  await page.goto('/');
});

test('GUI1/GUI2: search, categories, project menu navigation and focus', async ({ page }) => {
  const search = page.getByRole('searchbox', { name: 'Search instruments' });
  await search.fill('guitar');
  await page.getByRole('button', { name: 'Add Guitar track', exact: true }).click();
  await expect(page.getByTestId('track')).toHaveCount(1);
  await search.fill('zzzz');
  await expect(page.getByText('No sounds found')).toBeVisible();
  await page.getByRole('button', { name: 'Clear instrument search' }).click();
  const project = page.getByRole('button', { name: 'Project actions' });
  await project.focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: /^Import JSON/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('button', { name: /^Export JSON/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(project).toBeFocused();
});

test('GUI3: guided Kick cells are the editable cells, and progress survives track selection', async ({ page }) => {
  const guide = page.getByRole('region', { name: 'Getting started' });
  await guide.getByRole('button', { name: 'Next tip' }).click();
  await guide.getByRole('button', { name: 'Add a drum kit' }).click();
  for (const step of [1, 9]) {
    const cell = page.getByRole('button', { name: 'Kick step ' + step, exact: true });
    await expect(cell).toHaveAttribute('data-guided', 'true');
    await cell.click();
    await expect(cell).toHaveAttribute('aria-pressed', 'true');
  }
  await addTrack(page, 'Grand Piano');
  await guide.getByRole('button', { name: 'Open Drums drum machine' }).click();
  await expect(page.getByRole('button', { name: 'Kick step 9', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await guide.getByRole('button', { name: 'Dismiss guide' }).click();
  await expect(page.locator('[data-guided="true"]')).toHaveCount(0);
});

test('GUI5/GUI6: keyboard labels and actual synth ranges remain usable', async ({ page }) => {
  await addTrack(page, 'Synth Bass');
  const grit = page.getByRole('slider', { name: 'Grit (FM)' });
  await grit.focus();
  await page.keyboard.press('ArrowRight');
  await expect(grit).toHaveValue('0.5');
  await expect(page.locator('.synth-knob').first()).toContainText('0.5');
  for (const key of await page.locator('.kb button').all()) await expect(key.locator('.pitch')).toHaveText(/^[A-G]/);
  await expect(page.locator('.kb .mouse-key').first()).toBeVisible();
});

test('GUI7: compact track actions rename, duplicate and keep focus recoverable', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  await trackMenu(page, 'Drums');
  await page.getByRole('button', { name: 'Rename Drums', exact: true }).click();
  const input = page.getByRole('textbox', { name: 'New name for Drums' });
  await expect(input).toBeFocused();
  await input.fill('Beat');
  await input.press('Enter');
  await trackMenu(page, 'Beat');
  await page.getByRole('button', { name: 'Duplicate Beat', exact: true }).click();
  await expect(page.getByTestId('track')).toHaveCount(2);
  await trackMenu(page, 'Beat copy');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Track actions for Beat copy', exact: true })).toBeFocused();
  await trackMenu(page, 'Beat copy');
  await page.getByRole('button', { name: 'Delete Beat copy', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Track list', exact: true })).toBeFocused();
});

for (const width of [400, 768, 1024, 1440]) {
  test('GUI9: contained responsive layout at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.reload();
    await page.getByRole('button', { name: 'Dismiss guide' }).click();
    await addTrack(page, 'Drum Kit');
    await expect(page.getByRole('button', { name: 'Save draft', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width + 1);
    const editor = page.getByLabel('Editor');
    await editor.getByRole('button', { name: 'Kick step 16', exact: true }).scrollIntoViewIfNeeded();
    await expect(editor.getByRole('button', { name: 'Kick step 16', exact: true })).toBeVisible();
  });
}
test('GUI9: 125 and 150 percent content scaling retains controls', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await addTrack(page, 'Drum Kit');
  for (const zoom of [1.25, 1.5]) {
    await page.evaluate((z) => {
      document.documentElement.style.zoom = String(z);
    }, zoom);
    await page.getByRole('button', { name: 'Project actions' }).click();
    await expect(page.getByRole('button', { name: /^Export JSON/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Kick step 16', exact: true }).scrollIntoViewIfNeeded();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1441);
  }
});
