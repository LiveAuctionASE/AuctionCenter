import { test as base, expect } from '@playwright/test';
export type { Page } from '@playwright/test';
export const corsHeaders = {
  'access-control-allow-origin': 'http://127.0.0.1:5173',
  'access-control-allow-credentials': 'true',
  'access-control-allow-headers': 'content-type,x-csrf-token',
  'access-control-allow-methods': 'GET,POST,PATCH,PUT,OPTIONS',
};
// These are frontend contract tests. Unhandled requests fail instead of using a live backend.
export const test = base.extend<{ api: void }>({
  api: [
    async ({ page }, use) => {
      await page.route('**/api/**', async (route) => {
        const request = route.request();
        if (request.method() === 'OPTIONS') {
          await route.fulfill({ status: 204, headers: corsHeaders });
          return;
        }
        const path = new URL(request.url()).pathname.replace('/api', '');
        const defaults: Record<string, unknown> = {
          '/auth/session': { user: null, csrfToken: 'test-csrf' },
          '/auth/logout': {},
        };
        if (path.endsWith('/terms'))
          defaults[path] = {
            version: 'v1',
            text: 'Auction terms for testing.',
          };
        if (path.endsWith('/registration')) defaults[path] = null;
        if (path.endsWith('/disputes/mine')) defaults[path] = [];
        await route.fulfill({
          status: path in defaults ? 200 : 501,
          headers: corsHeaders,
          json:
            defaults[path] ??
            (path in defaults ? null : { code: 'UNMOCKED_ENDPOINT' }),
        });
      });
      await use();
    },
    { auto: true },
  ],
});
export { expect };
