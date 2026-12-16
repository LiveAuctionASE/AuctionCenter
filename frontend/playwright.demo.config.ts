import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({
  ...base,
  testMatch: '**/demo.spec.ts',
  testIgnore: [],
  outputDir: 'test-results/demo',
  reporter: process.env.CI
    ? [
        ['github'],
        ['html', { outputFolder: 'playwright-report/demo', open: 'never' }],
      ]
    : 'list',
  use: { ...base.use, baseURL: 'http://127.0.0.1:5174' },
  webServer: {
    command:
      'npm run dev -- --host 127.0.0.1 --port 5174 --strictPort --bypass-lock',
    env: { VITE_USE_MOCK_API: 'true', VITE_USE_SAMPLE_AUCTIONS: 'false' },
    url: 'http://127.0.0.1:5174',
    reuseExistingServer: false,
  },
});
