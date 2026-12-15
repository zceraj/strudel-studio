/**
 * Phone audio E2E tests, using the real Strudel engine (not the stub in workspace.spec.ts).
 *
 * Phones (iOS Safari above all) only let a page start audio if the AudioContext is created or
 * resumed *while the tap is being handled*. Anything after an `await` that waits on the network
 * (loading Strudel, loading samples) is too late, and the context stays "suspended": no sound.
 *
 * We can't hear the speaker from a test, so an init script wraps AudioContext and records, for each
 * context, whether it was created and resumed during a tap, and its final state.
 */
import { expect, test } from './fixture';
import { devices, type Page } from '@playwright/test';
import { ROUTES, addTrack, editor } from './helpers';

test.use({ ...devices['Pixel 7'] });

interface AudioLog {
  contexts: { createdInGesture: boolean; resumedInGesture: boolean; state: AudioContextState }[];
}

/** Record every AudioContext the page makes, and whether it was created/resumed inside a tap. */
async function watchAudio(page: Page) {
  await page.addInitScript(() => {
    // "In a gesture" = from the start of a tap's click dispatch until it has reached window again.
    // React handles clicks at its root, which is inside that window, along with any microtasks it
    // queues; anything waiting on the network or a timer runs later and counts as outside.
    let inGesture = false;
    for (const type of ['touchend', 'pointerup', 'click']) {
      window.addEventListener(type, () => (inGesture = true), true);
      window.addEventListener(type, () => (inGesture = false), false);
    }

    const contexts: { ctx: AudioContext; createdInGesture: boolean; resumedInGesture: boolean }[] = [];
    const Native = window.AudioContext;
    class Watched extends Native {
      constructor(options?: AudioContextOptions) {
        super(options);
        contexts.push({ ctx: this, createdInGesture: inGesture, resumedInGesture: false });
        (window as unknown as { __lastCtx: AudioContext }).__lastCtx = this;
      }
      resume() {
        const entry = contexts.find((c) => c.ctx === this);
        if (entry && inGesture) entry.resumedInGesture = true;
        return super.resume();
      }
    }
    window.AudioContext = Watched;
    (window as unknown as { __audio: () => AudioLog }).__audio = () => ({
      contexts: contexts.map(({ ctx, createdInGesture, resumedInGesture }) => ({
        createdInGesture,
        resumedInGesture,
        state: ctx.state,
      })),
    });
  });
}

const audioLog = (page: Page) => page.evaluate(() => (window as unknown as { __audio: () => AudioLog }).__audio());

test.beforeEach(async ({ page }) => {
  // Keep the test offline and fast: every sample bank is served as an empty one.
  await page.route(/raw\.githubusercontent\.com|strudel\.cc|codeberg\.org/, (route) =>
    route.fulfill({ contentType: 'application/json', body: '{}' }),
  );
  await watchAudio(page);
  await page.goto(ROUTES.workspace);
  await expect(page.getByRole('heading', { name: 'Strudel Sous' })).toBeVisible();
});

test('F11 (phone): tapping Play unlocks audio during the tap and Strudel uses that context', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  expect((await audioLog(page)).contexts).toHaveLength(0); // no audio before the user asks for it

  await page.getByRole('button', { name: 'Play', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('alert')).toHaveCount(0);

  const { contexts } = await audioLog(page);
  // One shared context: if Strudel made its own later, that one would be created outside the tap.
  expect(contexts).toHaveLength(1);
  expect(contexts[0].createdInGesture).toBe(true);
  expect(contexts[0].resumedInGesture).toBe(true);
  await expect.poll(async () => (await audioLog(page)).contexts[0].state).toBe('running');
});

test('F11 (phone): tapping a drum cell to preview it also unlocks audio', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  await editor(page).getByRole('button', { name: 'Kick step 1', exact: true }).tap();

  await expect.poll(async () => (await audioLog(page)).contexts.length).toBe(1);
  const [ctx] = (await audioLog(page)).contexts;
  expect(ctx.createdInGesture).toBe(true);
  expect(ctx.resumedInGesture).toBe(true);

  // Pressing Play afterwards reuses the same context rather than making a second one.
  await page.getByRole('button', { name: 'Play', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toBeVisible({ timeout: 15_000 });
  expect((await audioLog(page)).contexts).toHaveLength(1);
});

test('F11 (phone): Play resumes audio again after the phone suspended it', async ({ page }) => {
  await addTrack(page, 'Drum Kit');
  const play = page.getByRole('button', { name: 'Play', exact: true });
  const stop = page.getByRole('button', { name: 'Stop', exact: true });
  await play.tap();
  await expect(stop).toBeVisible({ timeout: 15_000 });
  await stop.tap();

  // iOS suspends ("interrupts") audio after a call, a lock or switching apps.
  await page.evaluate(async () => {
    const w = window as unknown as { __lastCtx?: AudioContext };
    await w.__lastCtx?.suspend();
  });
  await play.tap();
  await expect(stop).toBeVisible();
  const { contexts } = await audioLog(page);
  expect(contexts).toHaveLength(1);
  await expect.poll(async () => (await audioLog(page)).contexts[0].state).toBe('running');
});
