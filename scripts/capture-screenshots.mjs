import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
const base = process.cwd(),
  dir = path.join(base, 'docs/screenshots');
fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  });
  await context.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname !== 'sous.test') return route.fulfill({ contentType: 'application/json', body: '{}' });
    let p = u.pathname;
    if (p === '/') p = '/index.html';
    const file = path.join(base, 'dist', p);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'Not found' });
    await route.fulfill({
      contentType: p.endsWith('.js')
        ? 'application/javascript'
        : p.endsWith('.css')
          ? 'text/css'
          : p.endsWith('.svg')
            ? 'image/svg+xml'
            : 'text/html',
      body: fs.readFileSync(file),
    });
  });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.log('PAGE ERROR:', e.message));
  await page.goto('https://sous.test/');
  await page.getByRole('button', { name: 'Dismiss guide' }).click();
  await page.getByRole('button', { name: 'Project actions' }).click();
  await page.getByRole('button', { name: /^Load example/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Load example', exact: true }).click();
  await page.getByRole('button', { name: 'Pocket drums', exact: true }).click();
  await page.screenshot({ path: path.join(dir, 'drums-after.png'), fullPage: true });
  await page.getByRole('button', { name: 'Grand Piano', exact: true }).click();
  await page.screenshot({ path: path.join(dir, 'chords-after.png'), fullPage: true });
  await page.getByRole('button', { name: 'Warm bass', exact: true }).click();
  await page.screenshot({ path: path.join(dir, 'synth-after.png'), fullPage: true });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.screenshot({ path: path.join(dir, 'light-after.png'), fullPage: true });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 400, height: 860 });
  await page.screenshot({ path: path.join(dir, 'phone-after.png'), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('button', { name: 'Help / getting started' }).click();
  await page.getByRole('button', { name: 'Next tip' }).click();
  await page.getByRole('button', { name: 'Open Pocket drums drum machine' }).click();
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            window.scrollTo({ top: 0, behavior: 'instant' });
            requestAnimationFrame(resolve);
          }),
        ),
      ),
  );
  await page.screenshot({ path: path.join(dir, 'guide-after.png'), fullPage: true });
  console.log('Captured actual production UI; Chromium ' + browser.version());
} finally {
  await browser.close();
}
