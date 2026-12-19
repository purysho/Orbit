import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.js',
  timeout: 30000,
  use: { baseURL: process.env.E2E_BASE || 'http://127.0.0.1:4173/' },
  webServer: process.env.E2E_BASE ? undefined : {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    port: 4173, reuseExistingServer: !process.env.CI, timeout: 120000,
  },
});
