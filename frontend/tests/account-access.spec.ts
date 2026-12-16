import { test, expect, corsHeaders } from './fixtures';
import { makeUser, mockApi, sessionReply } from './apiMock';

test('account summary shows the signed-in name, email and assigned roles', async ({
  page,
}) => {
  const user = makeUser(['auction-manager', 'admin']);
  await mockApi(page, ({ path }) =>
    path === '/auth/session' ? sessionReply(user) : undefined,
  );
  await page.goto('/account');
  const main = page.getByRole('main');
  await expect(
    main.getByRole('heading', { name: user.name, exact: true }),
  ).toBeVisible();
  await expect(main.getByText(user.email, { exact: true })).toBeVisible();
  const roles = main.getByRole('list', { name: 'Account roles' });
  await expect(roles).toBeVisible();
  await expect(roles.getByRole('listitem')).toHaveText([
    'Auction manager',
    'Administrator',
  ]);
});

test('guests return to a protected page after login, with Bearer authentication', async ({
  page,
}) => {
  let signedIn = false;
  const user = makeUser();
  const received = await mockApi(page, ({ path }) => {
    if (path === '/auth/session') return sessionReply(signedIn ? user : null);
    if (path === '/auth/login') {
      signedIn = true;
      return { json: { accessToken: 'test-access-token', user } };
    }
  });
  await page.goto('/account');
  await expect(page).toHaveURL(/login\?returnTo=%2Faccount$/);
  await page.getByLabel('Email', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill('Password123!');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'My account', exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'My account', exact: true }),
  ).toBeVisible();
  expect(
    received.find((entry) => entry.path === '/auth/login')?.authorization,
  ).toBe(undefined);
  expect(
    received.filter((entry) => entry.path === '/auth/session').at(-1)
      ?.authorization,
  ).toBe('Bearer test-access-token');
});

test('account details and password changes send the intended data', async ({
  page,
}) => {
  let user = makeUser();
  let passwordChanged = false;
  const received = await mockApi(page, ({ path, body }) => {
    if (path === '/auth/session')
      return sessionReply(passwordChanged ? null : user);
    if (path === '/account') {
      user = { ...user, name: String(body.name), email: String(body.email) };
      return { json: user };
    }
    if (path === '/account/change-password') {
      passwordChanged = true;
      return { status: 204 };
    }
  });
  await page.goto('/account');
  const profile = page.getByRole('form', {
    name: 'Account details',
    exact: true,
  });
  await profile.getByLabel('Full name').fill('Alex Updated');
  await profile
    .getByLabel('Email', { exact: true })
    .fill('updated@example.com');
  await profile.getByLabel('Current password').fill('oldpassword');
  await profile.getByRole('button', { name: 'Save account' }).click();
  await expect(profile.getByRole('status')).toContainText('Account updated');
  const password = page.getByRole('form', {
    name: 'Change password',
    exact: true,
  });
  await password.getByLabel('Current password').fill('oldpassword');
  await password
    .getByLabel('New password', { exact: true })
    .fill('Newpassword1!');
  await password.getByLabel('Confirm new password').fill('mismatched');
  await password.getByRole('button', { name: 'Change password' }).click();
  await expect(password.getByLabel('Confirm new password')).toBeFocused();
  expect(
    received.filter((entry) => entry.path === '/account/change-password'),
  ).toHaveLength(0);
  await password.getByLabel('Confirm new password').fill('Newpassword1!');
  await password.getByRole('button', { name: 'Change password' }).click();
  await expect(
    page.getByRole('heading', { name: 'Login', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Password changed');
  expect(received.find((entry) => entry.path === '/account')?.body).toEqual({
    name: 'Alex Updated',
    email: 'updated@example.com',
    currentPassword: 'oldpassword',
  });
  expect(
    received.find((entry) => entry.path === '/account/change-password')?.body,
  ).toEqual({ currentPassword: 'oldpassword', password: 'Newpassword1!' });
});

test('failed logout keeps the account visible, successful logout ends the session', async ({
  page,
}) => {
  let signedIn = true;
  let fail = true;
  const received = await mockApi(page, ({ path }) => {
    if (path === '/auth/session')
      return sessionReply(signedIn ? makeUser() : null);
    if (path === '/auth/logout') {
      if (fail) return { status: 500 };
      signedIn = false;
      return { status: 204 };
    }
  });
  await page.goto('/account');
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Something went wrong');
  await expect(
    page.getByRole('heading', { name: 'My account', exact: true }),
  ).toBeVisible();
  fail = false;
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(page).toHaveURL(/login\?returnTo=%2Faccount$/);
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Login', exact: true }),
  ).toBeVisible();
  expect(
    received.filter((entry) => entry.path === '/auth/logout'),
  ).toHaveLength(2);
});

test('a protected API 401 clears access and returns to login', async ({
  page,
}) => {
  await mockApi(page, ({ path }) => {
    if (path === '/auth/session') return sessionReply(makeUser(['admin']));
    if (path === '/admin/accounts') return { status: 401 };
  });
  await page.goto('/admin');
  await expect(page).toHaveURL(/login\?returnTo=%2Fadmin$/);
  await expect(
    page.getByRole('link', { name: 'Admin', exact: true }),
  ).toHaveCount(0);
});

test('session outages fail closed and allow retry', async ({ page }) => {
  let fail = true;
  await mockApi(page, ({ path }) =>
    path === '/auth/session'
      ? fail
        ? { status: 503 }
        : sessionReply(makeUser())
      : undefined,
  );
  await page.goto('/account');
  await expect(
    page.getByRole('heading', { name: 'My account', exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole('main')).toContainText(
    'Account service unavailable',
  );
  fail = false;
  await page
    .getByRole('alert')
    .filter({ hasText: 'Account service unavailable' })
    .getByRole('button', { name: 'Try again' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'My account', exact: true }),
  ).toBeVisible();
});

for (const path of [
  '/admin',
  '/catalogue',
  '/management',
  '/management/auctions/a1',
]) {
  test(`bidders cannot open staff route ${path}`, async ({ page }) => {
    const requests = await mockApi(page, ({ path }) =>
      path === '/auth/session' ? sessionReply(makeUser()) : undefined,
    );
    await page.goto(path);
    await expect(
      page.getByRole('heading', { name: 'Access denied' }),
    ).toBeVisible();
    expect(
      requests.filter((entry) => !entry.path.startsWith('/auth/')),
    ).toHaveLength(0);
  });
}

test('disabled accounts cannot enter protected pages', async ({ page }) => {
  await mockApi(page, ({ path }) =>
    path === '/auth/session'
      ? sessionReply({ ...makeUser(['admin']), status: 'disabled' })
      : undefined,
  );
  await page.goto('/admin');
  await expect(page).toHaveURL(/login\?returnTo=%2Fadmin$/);
});

test('current-password errors preserve the session and allow correction', async ({
  page,
}) => {
  await mockApi(page, ({ path }) => {
    if (path === '/auth/session') return sessionReply(makeUser());
    if (path === '/account')
      return { status: 403, json: { code: 'CURRENT_PASSWORD_INVALID' } };
  });
  await page.goto('/account');
  const profile = page.getByRole('form', {
    name: 'Account details',
    exact: true,
  });
  await profile.getByLabel('Current password').fill('incorrect');
  await profile.getByRole('button', { name: 'Save account' }).click();
  await expect(profile.getByRole('alert')).toContainText(
    'Current password is incorrect.',
  );
  await expect(
    page.getByRole('heading', { name: 'My account', exact: true }),
  ).toBeVisible();
  await expect(
    profile.getByRole('button', { name: 'Save account' }),
  ).toBeEnabled();
});

test('account mutations stay pending and ignore repeated submissions', async ({
  page,
}) => {
  const user = makeUser();
  await mockApi(page, ({ path }) =>
    path === '/auth/session' ? sessionReply(user) : undefined,
  );
  let writes = 0;
  let release = () => {};
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/api/account', async (route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }
    writes += 1;
    await ready;
    await route.fulfill({ headers: corsHeaders, json: user });
  });
  await page.goto('/account');
  const profile = page.getByRole('form', {
    name: 'Account details',
    exact: true,
  });
  await profile.getByLabel('Current password').fill('old-password');
  const submit = profile.getByRole('button', { name: 'Save account' });
  await submit.click();
  await expect(submit).toBeDisabled();
  await expect(submit).toHaveAttribute('aria-busy', 'true');
  await profile.dispatchEvent('submit');
  expect(writes).toBe(1);
  release();
  await expect(profile.getByRole('status')).toContainText('Account updated');
  await expect(submit).toBeEnabled();
});

test('server validation messages appear on matching account fields and receive focus', async ({
  page,
}) => {
  await mockApi(page, ({ path }) => {
    if (path === '/auth/session') return sessionReply(makeUser());
    if (path === '/account')
      return {
        status: 422,
        json: {
          code: 'VALIDATION_ERROR',
          errors: [
            { field: 'email', message: 'Use an approved email address.' },
          ],
        },
      };
  });
  await page.goto('/account');
  const form = page.getByRole('form', { name: 'Account details', exact: true });
  await form.getByLabel('Current password').fill('valid');
  await form.getByRole('button', { name: 'Save account' }).click();
  await expect(
    form.getByLabel('Email', { exact: true }),
  ).toHaveAccessibleDescription('Use an approved email address.');
  await expect(form.getByLabel('Email', { exact: true })).toBeFocused();
});
