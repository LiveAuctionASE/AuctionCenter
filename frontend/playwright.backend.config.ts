import { defineConfig } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import base from './playwright.config';

// Read local bootstrap credentials without committing or printing them.
const local = existsSync('../backend/.env')
  ? parseEnv(readFileSync('../backend/.env', 'utf8'))
  : {};
process.env.BACKEND_ADMIN_EMAIL ??= local.BOOTSTRAP_ADMIN_EMAIL;
process.env.BACKEND_ADMIN_PASSWORD ??= local.BOOTSTRAP_ADMIN_PASSWORD;
process.env.BACKEND_API_URL ??= 'http://localhost:3000/api';
process.env.MAILPIT_URL ??= 'http://localhost:8025';

export default defineConfig({
  ...base,
  testMatch: '**/backend.spec.ts',
  testIgnore: [],
  workers: 1,
  retries: 0,
  timeout: 45_000,
  outputDir: 'test-results/backend',
  use: { ...base.use, baseURL: 'http://127.0.0.1:5173' },
  webServer: {
    command:
      'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort --bypass-lock',
    env: {
      VITE_API_BASE_URL: process.env.BACKEND_API_URL,
      VITE_USE_MOCK_API: 'false',
      VITE_USE_SAMPLE_AUCTIONS: 'false',
    },
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: false,
  },
});
