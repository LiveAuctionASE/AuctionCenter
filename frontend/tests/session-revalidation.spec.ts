import { test, expect, corsHeaders, type Page } from './fixtures';
import { makeUser, mockApi, sessionReply } from './apiMock';

async function signIn(page: Page) {
  const user = makeUser();
  await mockApi(page, ({ path, authorization }) => {
    if (path === '/auth/login')
      return { json: { accessToken: 'revalidation-token', user } };
    if (path === '/auth/session')
      return sessionReply(authorization ? user : null);
  });
  await page.goto('/login?returnTo=%2Faccount');
  await page.getByLabel('Email', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill('Password123!');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'My account', exact: true }),
  ).toBeVisible();
}

function profile(page: Page) {
  return page.getByRole('form', { name: 'Account details', exact: true });
}
async function expectDraft(page: Page, name = 'Alex') {
  await expect(
    page.getByText(`Signed in as ${name}`, { exact: true }),
  ).toBeVisible();
  await expect(profile(page).getByLabel('Full name')).toHaveValue(
    'Unsaved name',
  );
  await expect(profile(page).getByLabel('Email', { exact: true })).toHaveValue(
    'unsaved@example.com',
  );
  await expect(profile(page).getByLabel('Current password')).toHaveValue(
    'Unsaved123!',
  );
}

for (const failure of [
  '503 on focus',
  'network error while polling',
] as const) {
  test(`session ${failure} preserves sign-in and form data through retry`, async ({
    page,
  }) => {
    await page.clock.install();
    await signIn(page);
    await profile(page).getByLabel('Full name').fill('Unsaved name');
    await profile(page)
      .getByLabel('Email', { exact: true })
      .fill('unsaved@example.com');
    await profile(page).getByLabel('Current password').fill('Unsaved123!');
    const stored = await page.evaluate(() => JSON.stringify(sessionStorage));

    await page.route('**/api/auth/session', async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: corsHeaders });
      } else if (failure === '503 on focus') {
        await route.fulfill({ status: 503, headers: corsHeaders, json: {} });
      } else {
        await route.abort('failed');
      }
    });
    if (failure === '503 on focus')
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    else await page.clock.fastForward(30_000);

    const notice = page
      .getByRole('alert')
      .filter({ hasText: 'Account service unavailable' });
    await expect(notice).toContainText('unsaved changes have been kept');
    await expectDraft(page);
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).toBe(
      stored,
    );

    let release = () => {};
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/auth/session', async (route) => {
      if (route.request().method() === 'OPTIONS') {
        await route.fulfill({ status: 204, headers: corsHeaders });
        return;
      }
      await pending;
      await route.fulfill({
        headers: corsHeaders,
        json: { user: { ...makeUser(), name: 'Alex refreshed' } },
      });
    });
    const retry = page.waitForRequest(
      (request) =>
        request.url().endsWith('/auth/session') && request.method() === 'GET',
    );
    await notice.getByRole('button', { name: 'Try again' }).click();
    await retry;
    await expectDraft(page);
    release();
    // The updated server name confirms the retry finished and rendered.
    await expectDraft(page, 'Alex refreshed');
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(await page.evaluate(() => JSON.stringify(sessionStorage))).toBe(
      stored,
    );

    await page.route('**/api/auth/session', (route) =>
      route.fulfill({ headers: corsHeaders, json: { user: null } }),
    );
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page).toHaveURL(/\/login\?returnTo=%2Faccount$/);
    await expect(
      page.getByText('Signed in as Alex refreshed', { exact: true }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() =>
        Object.keys(sessionStorage).some((key) =>
          key.startsWith('livebid.accessToken:'),
        ),
      ),
    ).toBe(false);
  });
}
