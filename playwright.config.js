import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:43927/blocks-ui/', trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/serve.js', port: 43927, reuseExistingServer: false },
});
