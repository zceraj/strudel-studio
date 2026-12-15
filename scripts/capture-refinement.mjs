import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
const phase = process.argv[2] || 'after';
if (!['before', 'after'].includes(phase)) throw Error('Use before or after');
const base = process.cwd(),
  dir = path.join(base, 'docs/screenshots');
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1100 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  });
  await context.route('**/*', async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname !== 'sous.test') return route.fulfill({ contentType: 'application/json', body: '{}' });
    const p = u.pathname === '/' ? '/index.html' : u.pathname,
      file = path.join(base, 'dist', p);
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'Not found' });
    return route.fulfill({
      contentType: p.endsWith('.js') ? 'application/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html',
      body: fs.readFileSync(file),
    });
  });
  const page = await context.newPage();
  await page.goto('https://sous.test/');
  await page.getByRole('button', { name: 'Dismiss guide' }).click();
  await page.getByRole('button', { name: 'Project actions' }).click();
  await page.getByRole('button', { name: /^Load example/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Load example', exact: true }).click();
  await page.getByRole('button', { name: 'Pocket drums', exact: true }).click();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  const geometry = await page.evaluate(() =>
    Object.fromEntries(
      ['.grid-scroll', '.grid', '.song-lane', '.song-row', '.track-tools button'].map((sel) => {
        const el = document.querySelector(sel),
          r = el.getBoundingClientRect(),
          s = getComputedStyle(el);
        return [
          sel,
          {
            clientWidth: el.clientWidth,
            scrollWidth: el.scrollWidth,
            clientHeight: el.clientHeight,
            scrollHeight: el.scrollHeight,
            width: r.width,
            height: r.height,
            overflowX: s.overflowX,
            overflowY: s.overflowY,
          },
        ];
      }),
    ),
  );
  fs.writeFileSync('verification/refinement-' + phase + '-geometry.json', JSON.stringify(geometry, null, 2) + '\n');
  await page.screenshot({ path: path.join(dir, 'refinement-' + phase + '-desktop.png'), fullPage: true });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.screenshot({ path: path.join(dir, 'refinement-' + phase + '-light.png'), fullPage: true });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 900, height: 1000 });
  await page.reload();
  await page.screenshot({ path: path.join(dir, 'refinement-' + phase + '-collapsed.png'), fullPage: true });
  await page.setViewportSize({ width: 400, height: 900 });
  await page.reload();
  await page.screenshot({ path: path.join(dir, 'refinement-' + phase + '-phone.png'), fullPage: true });
  console.log(
    'Captured ' +
      phase +
      ' actual production screenshots in dark/light/medium/phone layouts. Chromium ' +
      browser.version(),
  );
} finally {
  await browser.close();
}
