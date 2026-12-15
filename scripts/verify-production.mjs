import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
const folder = path.resolve(process.argv[2] || 'dist'),
  prefix = process.argv[3] || '/';
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'sous.test') return route.fulfill({ contentType: 'application/json', body: '{}' });
    let rel = url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) : url.pathname.slice(1);
    if (!rel) rel = 'index.html';
    const file = path.resolve(folder, rel);
    if (!file.startsWith(folder + path.sep) || !fs.existsSync(file))
      return route.fulfill({ status: 404, body: 'Not found' });
    return route.fulfill({
      contentType: file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : 'text/html',
      body: fs.readFileSync(file),
    });
  });
  await page.goto('https://sous.test' + prefix);
  await page.getByRole('heading', { name: 'Strudel Sous', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Add Drum Kit track', exact: true }).click();
  await page.getByRole('button', { name: 'Kick step 1', exact: true }).click();
  assert.match(await page.getByTestId('generated-code').textContent(), /bd/);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('button', { name: 'Stop', exact: true }).waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  assert.equal(errors.length, 0, errors.join('\n'));
  console.log(
    'PASS production ' +
      prefix +
      ': built assets, GUI edit, generated code, real engine Play/Stop; no page errors. Chromium ' +
      browser.version(),
  );
} finally {
  await browser.close();
}
