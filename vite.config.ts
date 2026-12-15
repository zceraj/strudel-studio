/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // CI sets BASE_PATH (e.g. /strudel-studio/) for GitHub Pages; local dev and tests use '/'.
  base: process.env.BASE_PATH ?? '/',
  // Vitest (unit + component tests). Browser end-to-end tests live in tests/e2e and run with Playwright.
  test: {
    include: ['tests/{model,components,integration}/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
  },
});
