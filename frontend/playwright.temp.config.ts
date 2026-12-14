import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base,
  use: { ...base.use, baseURL: 'http://127.0.0.1:5175' },
  webServer: {
    command:
      'npm run dev -- --host 127.0.0.1 --port 5175 --strictPort --bypass-lock',
    env: { VITE_USE_SAMPLE_AUCTIONS: 'true', VITE_USE_MOCK_API: 'false' },
    url: 'http://127.0.0.1:5175',
    reuseExistingServer: false,
  },
});
