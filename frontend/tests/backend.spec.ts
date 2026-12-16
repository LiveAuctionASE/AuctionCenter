// Real gateway + users service + PostgreSQL + Mailpit. No API interception or fixtures.
import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { expectSignedOut, openSignedInTab } from './sessionTabs';
const api = process.env.BACKEND_API_URL ?? 'http://localhost:3000/api';
const tokenKey = `livebid.accessToken:${api}`;
const password = 'Integration123!';
const newPassword = 'Changed456!';
const emailFor = () => `web-integration-${randomUUID()}@example.com`;
const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

test('Swagger Authorize sends the Bearer token on optional session lookup', async ({
  page,
  request,
}) => {
  const registered = await request.post(`${api}/auth/register`, {
    data: { name: 'Swagger Test', email: emailFor(), password },
  });
  expect(registered.status()).toBe(201);
  const { accessToken, user } = await registered.json();
  await page.goto(`${api}/docs`);
  await page.getByRole('button', { name: 'Authorize', exact: true }).click();
  const dialog = page.locator('.dialog-ux');
  await dialog.getByRole('textbox').fill(accessToken);
  await dialog
    .getByRole('button', { name: 'Apply credentials', exact: true })
    .click();
  await dialog
    .getByRole('button', { name: 'Close', exact: true })
    .last()
    .click();
  const session = page.locator('.opblock').filter({
    has: page.getByText('/api/v1/auth/session', { exact: true }),
  });
  await session.locator('.opblock-summary').click();
  await session
    .getByRole('button', { name: 'Try it out', exact: true })
    .click();
  const response = page.waitForResponse(
    (result) => new URL(result.url()).pathname === '/api/v1/auth/session',
  );
  await session.getByRole('button', { name: 'Execute', exact: true }).click();
  const result = await response;
  // Compare as a boolean so a failing assertion cannot print the access token.
  expect(
    result.request().headers().authorization === `Bearer ${accessToken}`,
  ).toBe(true);
  expect(result.status()).toBe(200);
  expect((await result.json()).user?.id).toBe(user.id);
});

async function register(page: Page, email: string) {
  await page.goto('/register?returnTo=%2Faccount');
  await page.getByLabel('Full name').fill('Integration Bidder');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel('Confirm password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(
    page.getByRole('heading', { name: 'My account', exact: true }),
  ).toBeVisible();
}
async function login(page: Page, email: string, value: string) {
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(value);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}
async function storedToken(page: Page) {
  const token = await page.evaluate(
    (key) => sessionStorage.getItem(key),
    tokenKey,
  );
  expect(token).toBeTruthy();
  return token!;
}

test('real sessions share new tabs and logout without persisting credentials in localStorage', async ({
  page,
  context,
}) => {
  await register(page, emailFor());
  const other = await openSignedInTab(page, context, 'Integration Bidder');
  await other.getByRole('button', { name: 'Log out', exact: true }).click();
  await expectSignedOut(page, other);
  await page.reload();
  await expectSignedOut(page);
});

test('real server revocation is detected while idle and propagated to other tabs', async ({
  page,
  context,
  request,
}) => {
  await page.clock.install();
  await register(page, emailFor());
  const other = await openSignedInTab(page, context, 'Integration Bidder');
  const token = await storedToken(page);
  const response = await request.post(`${api}/auth/logout-all`, {
    headers: auth(token),
  });
  expect(response.status()).toBe(204);
  await page.clock.fastForward(30_000);
  await expectSignedOut(page, other);
});

test('real registration, reload, profile proof, password change, login and logout', async ({
  page,
  request,
}) => {
  const email = emailFor();
  const requests: { authorization?: string; csrf?: string }[] = [];
  page.on('request', (req) => {
    if (req.url() === `${api}/account` && req.method() === 'PATCH')
      requests.push({
        authorization: req.headers().authorization,
        csrf: req.headers()['x-csrf-token'],
      });
  });
  await register(page, email);
  const firstToken = await storedToken(page);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'My account', exact: true }),
  ).toBeVisible();
  const profile = page.getByRole('form', {
    name: 'Account details',
    exact: true,
  });
  await profile.getByLabel('Current password').fill('wrong');
  await profile.getByRole('button', { name: 'Save account' }).click();
  await expect(profile.getByRole('alert')).toContainText(
    'Current password is incorrect.',
  );
  await profile.getByLabel('Full name').fill('Updated Integration Bidder');
  await profile.getByLabel('Current password').fill(password);
  await profile.getByRole('button', { name: 'Save account' }).click();
  await expect(profile.getByRole('status')).toContainText('Account updated');
  expect(requests).toEqual([
    { authorization: `Bearer ${firstToken}`, csrf: undefined },
    { authorization: `Bearer ${firstToken}`, csrf: undefined },
  ]);
  await page.reload();
  await expect(profile.getByLabel('Full name')).toHaveValue(
    'Updated Integration Bidder',
  );
  const change = page.getByRole('form', {
    name: 'Change password',
    exact: true,
  });
  await change.getByLabel('Current password').fill(password);
  await change.getByLabel('New password', { exact: true }).fill(newPassword);
  await change.getByLabel('Confirm new password').fill(newPassword);
  await change
    .getByRole('button', { name: 'Change password', exact: true })
    .click();
  await expect(page).toHaveURL('/login?passwordChanged=1');
  expect(
    await page.evaluate((key) => sessionStorage.getItem(key), tokenKey),
  ).toBeNull();
  const revoked = await request.get(`${api}/auth/session`, {
    headers: auth(firstToken),
  });
  expect(await revoked.json()).toEqual({ user: null });
  const oldLogin = await request.post(`${api}/auth/login`, {
    data: { email, password },
  });
  expect(oldLogin.status()).toBe(401);
  await login(page, email, newPassword);
  await expect(
    page.getByRole('navigation', { name: 'Main navigation' }),
  ).toContainText('Signed in as Updated Integration Bidder');
  const nextToken = await storedToken(page);
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(
    page.getByRole('link', { name: 'Login', exact: true }),
  ).toBeVisible();
  const loggedOut = await request.get(`${api}/auth/session`, {
    headers: auth(nextToken),
  });
  expect(await loggedOut.json()).toEqual({ user: null });
});

test('real recovery email, single-use redemption and session revocation', async ({
  page,
  request,
}) => {
  const email = emailFor();
  await register(page, email);
  const oldToken = await storedToken(page);
  await page.goto('/forgot-password');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('status')).toContainText('Check your email');
  const mailbox = process.env.MAILPIT_URL ?? 'http://localhost:8025';
  let messageId = '';
  await expect
    .poll(async () => {
      const response = await request.get(`${mailbox}/api/v1/messages`);
      const data = await response.json();
      const mail = data.messages.find(
        (item: { ID: string; To: { Address: string }[] }) =>
          item.To.some((to) => to.Address === email),
      );
      messageId = mail?.ID ?? '';
      return messageId;
    })
    .not.toBe('');
  const mail = await (
    await request.get(`${mailbox}/api/v1/message/${messageId}`)
  ).json();
  const link = String(mail.Text).match(
    /https?:\/\/[^\s<>]+\/reset-password\?token=[^\s<>]+/,
  )?.[0];
  expect(link).toBeTruthy();
  const resetUrl = new URL(link!);
  await page.goto(`${resetUrl.pathname}${resetUrl.search}`);
  await page.getByLabel('New password', { exact: true }).fill(newPassword);
  await page.getByLabel('Confirm new password').fill(newPassword);
  await page.getByRole('button', { name: 'Reset password' }).click();
  await expect(page.getByRole('status')).toContainText('Password changed');
  expect(
    await page.evaluate((key) => sessionStorage.getItem(key), tokenKey),
  ).toBeNull();
  expect(
    await (
      await request.get(`${api}/auth/session`, { headers: auth(oldToken) })
    ).json(),
  ).toEqual({ user: null });
  const reset = await request.post(`${api}/auth/reset-password`, {
    data: {
      token: new URL(link!).searchParams.get('token'),
      password: newPassword,
    },
  });
  expect(reset.status()).toBe(400);
  expect((await reset.json()).code).toBe('INVALID_RECOVERY_TOKEN');
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Log in', exact: true })
    .click();
  await login(page, email, newPassword);
  await expect(
    page.getByRole('navigation', { name: 'Main navigation' }),
  ).toContainText('Signed in as Integration Bidder');
});

test('real admin search, role assignment, disablement and disabled login', async ({
  page,
  request,
  browser,
}) => {
  const adminEmail = process.env.BACKEND_ADMIN_EMAIL;
  const adminPassword = process.env.BACKEND_ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword)
    throw new Error(
      'Set BACKEND_ADMIN_EMAIL and BACKEND_ADMIN_PASSWORD or backend/.env bootstrap credentials.',
    );
  const email = emailFor();
  const created = await request.post(`${api}/auth/register`, {
    data: { name: 'Role Test', email, password },
  });
  expect(created.status()).toBe(201);
  const bidder = await created.json();
  await page.goto('/admin');
  await login(page, adminEmail, adminPassword);
  await expect(
    page.getByRole('heading', { name: 'Manage accounts', exact: true }),
  ).toBeVisible();
  await page.getByLabel('Find account').fill(email);
  const access = page.getByRole('form', {
    name: `Access for ${email}`,
    exact: true,
  });
  await access.getByLabel('Cataloguer', { exact: true }).check();
  await access.getByLabel('Auction manager', { exact: true }).check();
  const saved = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/admin/accounts/${bidder.user.id}`) &&
      response.request().method() === 'PATCH',
  );
  await access.getByRole('button', { name: 'Save access' }).click();
  expect((await saved).status()).toBe(200);
  await expect(access.getByLabel('Cataloguer', { exact: true })).toBeChecked();
  const current = await request.get(`${api}/auth/session`, {
    headers: auth(bidder.accessToken),
  });
  expect((await current.json()).user.roles).toEqual(
    expect.arrayContaining(['bidder', 'cataloguer', 'auction-manager']),
  );
  const context = await browser.newContext();
  const other = await context.newPage();
  try {
    await other.goto('http://127.0.0.1:5173/login?returnTo=%2Faccount');
    await login(other, email, password);
    await expect(
      other.getByRole('link', { name: 'Prepare lots', exact: true }),
    ).toBeVisible();
    await expect(
      other.getByRole('link', { name: 'Manage auctions', exact: true }),
    ).toBeVisible();
    await access.getByLabel('Account status').selectOption('disabled');
    const disabled = page.waitForResponse(
      (response) =>
        response.url().endsWith(`/admin/accounts/${bidder.user.id}`) &&
        response.request().method() === 'PATCH',
    );
    await access.getByRole('button', { name: 'Save access' }).click();
    expect((await disabled).status()).toBe(200);
    await expect(access.getByLabel('Account status')).toHaveValue('disabled');
    await other.reload();
    await expect(other).toHaveURL(/\/login\?returnTo=%2Faccount$/);
    await login(other, email, password);
    await expect(other.getByRole('alert')).toContainText(
      'Your account is disabled.',
    );
    const denied = await request.get(`${api}/admin/accounts`, {
      headers: auth(bidder.accessToken),
    });
    expect(denied.status()).toBe(401);
  } finally {
    await context.close();
  }
});

test('rejected stored tokens restore a guest and protected APIs enforce Bearer access', async ({
  page,
  request,
}) => {
  await page.goto('/login');
  await page.evaluate(
    ({ key }) => sessionStorage.setItem(key, 'invalid-token'),
    { key: tokenKey },
  );
  await page.goto('/account');
  await expect(page).toHaveURL(/\/login\?returnTo=%2Faccount$/);
  expect(
    await page.evaluate((key) => sessionStorage.getItem(key), tokenKey),
  ).toBeNull();
  expect((await request.patch(`${api}/account`, { data: {} })).status()).toBe(
    401,
  );
  const registered = await request.post(`${api}/auth/register`, {
    data: {
      name: 'Bidder',
      email: emailFor(),
      password,
      roles: ['admin'],
      status: 'disabled',
    },
  });
  expect(registered.status()).toBe(201);
  const data = await registered.json();
  expect(data.user.roles).toEqual(['bidder']);
  expect(data.user.status).toBe('active');
  expect(
    (
      await request.get(`${api}/admin/accounts`, {
        headers: auth(data.accessToken),
      })
    ).status(),
  ).toBe(403);
});

test('server-side revocation immediately clears protected frontend access', async ({
  page,
  request,
}) => {
  await register(page, emailFor());
  const token = await storedToken(page);
  expect(
    (
      await request.post(`${api}/auth/logout-all`, { headers: auth(token) })
    ).status(),
  ).toBe(204);
  const profile = page.getByRole('form', {
    name: 'Account details',
    exact: true,
  });
  await profile.getByLabel('Current password').fill(password);
  await profile.getByRole('button', { name: 'Save account' }).click();
  await expect(page).toHaveURL(/\/login\?returnTo=%2Faccount$/);
  expect(
    await page.evaluate((key) => sessionStorage.getItem(key), tokenKey),
  ).toBeNull();
});
