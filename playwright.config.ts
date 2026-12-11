import { defineConfig, devices } from '@playwright/test';

const base = process.env.VITE_BASE_PATH ?? '/';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:4173${base}`,
    viewport: { width: 390, height: 844 },
  },
  webServer: {
    command: 'npm run preview',
    url: `http://localhost:4173${base}`,
    reuseExistingServer: !process.env.CI,
  },
});
