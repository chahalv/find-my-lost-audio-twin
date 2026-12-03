import { defineConfig, devices } from '@playwright/test';
// Tests the local files in site/. The board is faked, so nothing reaches the real one.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 3,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
    { name: 'small-iphone', use: { ...devices['iPhone SE'], viewport: { width: 375, height: 667 } } },
    { name: 'android', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: { command: 'python3 -m http.server 4173 --bind 127.0.0.1 --directory site', url: 'http://127.0.0.1:4173/index.html', reuseExistingServer: true },
});
