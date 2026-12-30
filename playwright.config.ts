import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e/tests',
  // Every test makes its own recipe, so they can run side by side.
  fullyParallel: true,
  workers: 2,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  timeout: 60_000,
  // The backend's images run emulated on Apple silicon.
  expect: { timeout: 10_000 },
  use: {
    baseURL: 'http://localhost:4200',
    actionTimeout: 15_000,
    navigationTimeout: 15_000,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'node tools/ng.mjs serve --configuration e2e',
    url: 'http://localhost:4200',
    // An app that already runs may be set up for another backend.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
