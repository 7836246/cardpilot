import { defineConfig, devices } from '@playwright/test';

// Assumes the web app is already running on :3100 (pnpm dev).
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  reporter: 'line',
  use: {
    baseURL: process.env.CARDPILOT_API_BASE_URL ?? 'http://localhost:3100',
    headless: true,
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
