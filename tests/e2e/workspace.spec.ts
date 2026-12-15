/**
 * Workspace E2E tests against the real app.
 * Audio is replaced with a stub (see `stubAudio`), so these tests check what is sent to Strudel,
 * not what comes out of the speakers. Listening is covered by the manual tests (F11, F12).
 */
import { expect, test } from './fixture';
import { type Page } from '@playwright/test';
import { ROUTES, addTrack, editor, generatedCode, trackHead } from './helpers';

/** Replace the Strudel engine with a stub that records the code it was asked to play. */
async function stubAudio(page: Page) {
  await page.route(/\/src\/controller\/strudelEngine\.ts/, (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: `
        window.__played = [];
        window.__stopped = 0;
        let started = null, offset = 0; window.__starts = [];
        export async function play(code, at) { window.__played.push(code); window.__starts.push(at ?? null); if (at != null) { offset = at; started = performance.now(); } else started ??= performance.now(); }
        export function stop() { window.__stopped++; started = null; }
        export async function preview() {}
        // Pretend one bar lasts two seconds.
        export function getCycle() { return started == null ? null : offset + (performance.now() - started) / 2000; }
      `,
    }),
  );
}

const played = (page: Page) => page.evaluate(() => (window as unknown as { __played: string[] }).__played);
const cell = (page: Page, name: string) => editor(page).getByRole('button', { name, exact: true });

test.beforeEach(async ({ page }) => {
  await stubAudio(page);
  await page.goto(ROUTES.workspace);
  await expect(page.getByRole('heading', { name: 'Strudel Sous' })).toBeVisible();
  // Web fonts swap in late and move things; let them settle before measuring where to drag.
  await page.evaluate(() => document.fonts.ready);
});

test('F4: a new project starts empty', async ({ page }) => {
  await expect(page.getByTestId('track')).toHaveCount(0);
  await expect(generatedCode(page)).toContainText('silence');
});

test('I1: the four workspace areas are present and labelled', async ({ page }) => {
  await expect(page.getByRole('complementary', { name: 'Instruments' })).toBeVisible(); // instrument controls
  await expect(editor(page)).toBeVisible(); // pattern editor
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible(); // playback controls
  await expect(page.getByRole('complementary', { name: 'Generated Strudel code' })).toBeVisible(); // code panel
});

test('F6: dragging an instrument onto the tracks adds it at the bottom', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  await page
    .getByRole('button', { name: 'Add Guitar track' })
    .dragTo(page.getByRole('region', { name: 'Track list' }).getByText('Drop here to add a track'));
  await expect(page.getByTestId('track')).toHaveCount(2);
  await expect(page.getByTestId('track').last()).toContainText('Guitar');
  await expect(trackHead(page, 'Guitar')).toHaveAttribute('aria-current', 'true');
});

test('F8 / I11: drums and instruments show different controls', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  await expect(editor(page).getByRole('group', { name: 'Kick steps' })).toBeVisible();
  await expect(editor(page).getByLabel(/Add drum/)).toBeVisible();
  await expect(editor(page).getByRole('combobox', { name: 'Key' })).toHaveCount(0);

  await addTrack(page, 'Grand Piano');
  await expect(editor(page).getByRole('combobox', { name: 'Key' })).toBeVisible();
  await expect(editor(page).getByRole('group', { name: 'Chord timeline' })).toBeVisible();
  await expect(editor(page).getByLabel(/Add drum/)).toHaveCount(0);
  await expect(editor(page).getByRole('slider', { name: /Grit/ })).toHaveCount(0);

  await addTrack(page, 'Synth Bass');
  await expect(editor(page).getByRole('group', { name: 'C3 steps' })).toBeVisible();
  await expect(editor(page).getByRole('slider', { name: /Grit/ })).toBeVisible();
});

test('I3: the selected track is highlighted and its editor shown', async ({ page }) => {
  for (const name of ['Drum Kit', 'Grand Piano', 'Synth Bass']) await addTrack(page, name);
  for (const name of ['Grand Piano', 'Synth Bass', 'Drums']) {
    await trackHead(page, name).click();
    await expect(trackHead(page, name)).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.track.selected')).toHaveCount(1);
    await expect(page.locator('.track.selected')).toContainText(name);
    await expect(editor(page).getByRole('heading', { name })).toBeVisible();
  }
});

test('I4 / F7: toggling a cell changes its appearance and the code immediately', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  const kick = cell(page, 'Kick step 2');
  const before = await kick.evaluate((el) => getComputedStyle(el).backgroundColor);
  await kick.click();
  await expect(kick).toHaveAttribute('aria-pressed', 'true');
  expect(await kick.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(before);
  await expect(generatedCode(page)).toContainText('[~ bd ~ ~]');
  await kick.click();
  await expect(kick).toHaveAttribute('aria-pressed', 'false');
  expect(await kick.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(before);
});

test('every step in a grid is the same width', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  const widths = await editor(page)
    .getByRole('group', { name: 'Kick steps' })
    .getByRole('button')
    .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)));
  expect(new Set(widths).size).toBe(1);
});

test('chords: drag on the timeline to place a chord, drag its edge to make it longer', async ({ page }) => {
  await addTrack(page, 'Grand Piano');
  await editor(page).getByRole('button', { name: 'Use F' }).click();
  // The mouse can only reach what is on screen: bring the timeline into view first.
  await cell(page, 'Add F at bar 1, eighth 1').scrollIntoViewIfNeeded();
  const box = async (name: string) => (await cell(page, name).boundingBox())!;
  const a = await box('Add F at bar 1, eighth 1');
  const b = await box('Add F at bar 1, eighth 3');
  await page.mouse.move(a.x + 3, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 3, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
  await expect(generatedCode(page)).toContainText('chord("<[F _ _ ~ ~ ~ ~ ~] ~ ~ ~>")');

  const handle = editor(page).locator('.chord-handle').first();
  const h = (await handle.boundingBox())!;
  const end = await box('Add F at bar 2, eighth 8');
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + 3, h.y + h.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(generatedCode(page)).toContainText('chord("<F F ~ ~>")');
});

test('C3 / I10: build and play a pattern using only the graphical controls', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  for (const step of [1, 5, 9, 13]) await cell(page, `Kick step ${step}`).click();
  await cell(page, 'Snare step 5').click();
  await page.getByRole('slider', { name: 'Tempo' }).fill('100');

  const code = generatedCode(page);
  await expect(code).toContainText('setcpm(100/4)');
  await expect(code).toContainText('s("[bd ~ ~ ~] [bd ~ ~ ~] [bd ~ ~ ~] [bd ~ ~ ~], ~ [sd ~ ~ ~] ~ ~")');

  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(() => played(page)).toHaveLength(1);
  expect((await played(page))[0]).toBe((await code.textContent())?.trimEnd());

  // Instrument search is optional; composing did not require typing.
  await expect(page.getByRole('searchbox', { name: 'Search instruments' })).toHaveValue('');
});

test('F11 / I5: Play starts playback with a moving playhead, Stop ends it', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  const stoppedBefore = await page.evaluate(() => (window as unknown as { __stopped: number }).__stopped);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
  const playhead = editor(page).locator('button.cell.playing').first();
  await expect(playhead).toBeVisible();
  const first = await playhead.getAttribute('aria-label');
  await expect.poll(() => playhead.getAttribute('aria-label')).not.toBe(first);

  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await expect(editor(page).locator('.cell.playing')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __stopped: number }).__stopped)).toBe(stoppedBefore + 1);
});

test('F12: mute and solo change what is sent to Strudel', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  await cell(page, 'Kick step 1').click();
  await addTrack(page, 'Grand Piano');
  await editor(page).getByRole('button', { name: /^Pop/ }).click();
  await addTrack(page, 'Synth Bass');
  await cell(page, 'C3 step 1').click();

  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Mute Drums' }).click();
  await expect.poll(async () => (await played(page)).at(-1)).not.toContain('// Drums');
  expect((await played(page)).at(-1)).toContain('// Grand Piano');

  await page.getByRole('button', { name: 'Solo Synth Bass' }).click();
  await expect.poll(async () => (await played(page)).at(-1)).not.toContain('// Grand Piano');
  expect((await played(page)).at(-1)).toContain('// Synth Bass');
});

test('I2: Mute and Solo have tooltips', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  await expect(page.getByRole('button', { name: 'Mute Drums' })).toHaveAttribute('title', /mute/i);
  await expect(page.getByRole('button', { name: 'Solo Drums' })).toHaveAttribute('title', /solo/i);
});

test('I2: playback and recording controls have tooltips', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveAttribute('title', /.+/);
  await expect(page.getByRole('slider', { name: 'Tempo' })).toHaveAttribute('title', /.+/);
  await addTrack(page, 'Synth Bass');
  await expect(page.getByRole('button', { name: /Record into pattern/ })).toHaveAttribute('title', /.+/);
});

test.describe('code panel on smaller screens', () => {
  test('mid-size: starts collapsed on the side and opens over the workspace', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 800 });
    await page.reload();
    const toggle = page.getByRole('button', { name: 'Show code' });
    await expect(toggle).toBeVisible();
    await expect(generatedCode(page)).toBeHidden();

    const tracks = await page.getByRole('region', { name: 'Track list' }).boundingBox();
    const strip = await page.getByRole('complementary', { name: 'Generated Strudel code' }).boundingBox();
    expect(strip!.x).toBeGreaterThanOrEqual(tracks!.x + tracks!.width); // beside, not below

    await toggle.click();
    await expect(generatedCode(page)).toBeVisible();
    const panel = await page.getByRole('complementary', { name: 'Generated Strudel code' }).boundingBox();
    expect(panel!.x).toBeLessThan(tracks!.x + tracks!.width); // covers part of the workspace
    await page.keyboard.press('Escape');
    await expect(generatedCode(page)).toBeHidden();
  });

  test('phone: the code sits below the workspace', async ({ page }) => {
    await page.setViewportSize({ width: 400, height: 800 });
    await page.reload();
    await expect(generatedCode(page)).toBeVisible();
    const tracks = await page.getByRole('region', { name: 'Track list' }).boundingBox();
    const code = await page.getByRole('complementary', { name: 'Generated Strudel code' }).boundingBox();
    expect(code!.y).toBeGreaterThan(tracks!.y + tracks!.height);
  });
});
