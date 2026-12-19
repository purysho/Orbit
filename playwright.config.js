import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.js',
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: process.env.E2E_BASE || 'http://127.0.0.1:4173/' },
  webServer: process.env.E2E_BASE ? undefined : {
    // Build, then serve dist/ with a tiny static server (matches GitHub Pages behaviour).
    command: 'npm run build && node scripts/serve-dist.mjs',
    port: 4173, reuseExistingServer: !process.env.CI, timeout: 120000,
  },
});
