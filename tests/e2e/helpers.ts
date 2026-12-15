import { expect, type Page } from '@playwright/test';
export const ROUTES = { workspace: '/' } as const;
export const generatedCode = (page: Page) => page.getByTestId('generated-code');
export const trackHead = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Tracks' }).getByRole('button', { name, exact: true });
export async function revealInstruments(page: Page) {
  const collapsed = page.getByRole('complementary', { name: 'Instruments' }).getByRole('button', { expanded: false });
  while (await collapsed.count()) await collapsed.first().click();
}
export async function addTrack(page: Page, name: string) {
  await revealInstruments(page);
  await page.getByRole('button', { name: 'Add ' + name + ' track', exact: true }).click();
}
export const projectMenu = (page: Page) => page.getByRole('button', { name: 'Project actions' }).click();
export const trackMenu = (page: Page, name: string) =>
  page.getByRole('button', { name: 'Track actions for ' + name }).click();
export const editor = (page: Page) => page.getByLabel('Editor');
export const played = (page: Page) => page.evaluate(() => (window as unknown as { __played: string[] }).__played);

/** These are UI contract tests, not proof of audible output. Real engine tests are separate. */
export async function stubAudio(page: Page) {
  await page.route(/\/src\/controller\/strudelEngine\.ts/, (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: [
        'window.__played = []; window.__stopped = 0; let started = null, offset = 0; window.__starts = [];',
        'export async function play(code, at) { window.__played.push(code); window.__starts.push(at ?? null); if (at != null) { offset = at; started = performance.now(); } else started ??= performance.now(); }',
        'export function stop() { window.__stopped++; started = null; }',
        'export async function preview() {}',
        'export function getCycle() { return started == null ? null : offset + (performance.now() - started) / 2000; }',
      ].join('\n'),
    }),
  );
}
export async function loadExample(page: Page) {
  await projectMenu(page);
  await page.getByRole('button', { name: /^Load example/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Load example', exact: true }).click();
  await expect(page.getByTestId('track')).toHaveCount(3);
}
