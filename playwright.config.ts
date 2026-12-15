import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const offline = process.env.OFFLINE_BROWSER === '1';
export default defineConfig({
  testDir: './tests/e2e',
  outputDir: offline ? join(tmpdir(), 'sous-results-' + process.pid) : 'test-results',
  testMatch: '**/*.spec.ts',
  timeout: 45000,
  workers: offline ? 1 : undefined,
  reporter: [['list'], ['html', { open: 'never' }]],
  webServer: offline
    ? undefined
    : {
        command: 'npm run dev -- --strictPort --host localhost',
        url: 'http://localhost:5173',
        reuseExistingServer: !process.env.CI,
      },
  use: { baseURL: offline ? 'https://sous.test' : 'http://localhost:5173' },
});
