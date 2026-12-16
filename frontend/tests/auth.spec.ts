import { expect, test, type Page } from './fixtures';

// These isolated UI tests intercept the merged users-service contract.
// The separate backend suite exercises real HTTP, database, and email.
import { corsHeaders } from './fixtures';

type RequestBody = Record<string, string>;
type Reply = { status: number; json?: unknown };

async function fakeBackend(
  page: Page,
  path: string,
  reply: (body: RequestBody) => Reply,
) {
  const received: RequestBody[] = [];
  await page.route(`**${path}`, async (route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }
    const body = (request.postDataJSON() ?? {}) as RequestBody;
    received.push(body);
    await route.fulfill({ headers: corsHeaders, ...reply(body) });
  });
  return received;
}

function mainNavigation(page: Page) {
  return page.getByRole('navigation', { name: 'Main navigation' });
}

test('login shows an error for each empty field', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Log in' }).click();

  const email = page.getByLabel('Email');
  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription('Enter your email address.');
  await expect(page.getByLabel('Password')).toHaveAccessibleDescription(
    'Enter your password.',
  );

  await email.fill('bidder@example.com');
  await expect(email).not.toHaveAttribute('aria-invalid', 'true');
});

test('a wrong password is rejected and the right one signs in', async ({
  page,
}) => {
  const received = await fakeBackend(page, '/auth/login', ({ password }) =>
    password === 'correct-password'
      ? {
          status: 200,
          json: {
            accessToken: 'test-access-token',
            user: {
              id: 'u1',
              name: 'Alex',
              email: 'alex@example.com',
              status: 'active',
              roles: ['bidder'],
            },
          },
        }
      : { status: 401 },
  );
  await page.goto('/login');
  await page.getByLabel('Email').fill('alex@example.com');
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Email or password is incorrect.',
  );
  expect(received[0]).toEqual({
    email: 'alex@example.com',
    password: 'wrong-password',
  });

  await page.getByLabel('Password').fill('correct-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page).toHaveURL('/');
  const navigation = mainNavigation(page);
  await expect(navigation).toContainText('Signed in as Alex');
  await expect(navigation.getByRole('link', { name: 'Login' })).toHaveCount(0);

  await navigation.getByRole('button', { name: 'Log out' }).click();
  await expect(
    navigation.getByRole('link', { name: 'Login', exact: true }),
  ).toBeVisible();
});

test('login explains when the server cannot be reached', async ({ page }) => {
  await page.route('**/auth/login', (route) => route.abort());
  await page.goto('/login');
  await page.getByLabel('Email').fill('alex@example.com');
  await page.getByLabel('Password').fill('any-password');
  await page.getByRole('button', { name: 'Log in' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Something went wrong. Please try again.',
  );
  await expect(page.getByRole('button', { name: 'Log in' })).toBeEnabled();
});

test('register checks the fields and signs the new user in', async ({
  page,
}) => {
  const received = await fakeBackend(
    page,
    '/auth/register',
    ({ name, email }) =>
      email === 'taken@example.com'
        ? { status: 409 }
        : {
            status: 201,
            json: {
              accessToken: 'test-access-token',
              user: {
                id: 'u2',
                name,
                email,
                status: 'active',
                roles: ['bidder'],
              },
            },
          },
  );
  await page.goto('/login');
  await page.getByRole('main').getByRole('link', { name: 'Register' }).click();
  await expect(page).toHaveURL(/\/register$/);

  const password = page.getByLabel('Password', { exact: true });
  const confirmation = page.getByLabel('Confirm password');
  await page.getByLabel('Full name').fill('Test User');
  await page.getByLabel('Email').fill('not-an-email');
  await password.fill('short');
  await confirmation.fill('different');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByLabel('Email')).toBeFocused();
  await expect(
    page.getByText('Enter an email address like name@example.com.'),
  ).toBeVisible();
  await expect(page.getByText('Use at least 8 characters.')).toBeVisible();
  await expect(page.getByText('The passwords do not match.')).toBeVisible();
  expect(received).toHaveLength(0);

  await page.getByLabel('Email').fill('taken@example.com');
  await password.fill('Password123!');
  await confirmation.fill('Password123!');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'An account with this email already exists.',
  );

  await page.getByLabel('Email').fill('new.user@example.com');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/');
  await expect(mainNavigation(page)).toContainText('Signed in as Test User');
  expect(received.at(-1)).toEqual({
    name: 'Test User',
    email: 'new.user@example.com',
    password: 'Password123!',
  });
});

test('forgot password sends a link without revealing accounts', async ({
  page,
}) => {
  const received = await fakeBackend(page, '/auth/forgot-password', () => ({
    status: 204,
  }));
  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);

  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByLabel('Email')).toHaveAccessibleDescription(
    'Enter your email address.',
  );

  await page.getByLabel('Email').fill('someone@example.com');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(page.getByRole('status')).toContainText(
    'If an account exists for someone@example.com',
  );
  expect(received).toEqual([{ email: 'someone@example.com' }]);
});

test('reset password needs a valid link and matching passwords', async ({
  page,
}) => {
  const received = await fakeBackend(
    page,
    '/auth/reset-password',
    ({ token }) =>
      token === 'expired-token' ? { status: 400 } : { status: 204 },
  );
  await page.goto('/reset-password');
  await expect(page.getByRole('alert')).toContainText(
    'This reset link is not valid',
  );
  await expect(
    page.getByRole('link', { name: 'Request a new link' }),
  ).toHaveAttribute('href', '/forgot-password');

  await page.goto('/reset-password?token=valid-token');
  const confirmation = page.getByLabel('Confirm new password');
  await page.getByLabel('New password', { exact: true }).fill('Newpassword1!');
  await confirmation.fill('Newpassword2!');
  await page.getByRole('button', { name: 'Reset password' }).click();
  await expect(confirmation).toBeFocused();
  await expect(confirmation).toHaveAccessibleDescription(
    'The passwords do not match.',
  );

  await confirmation.fill('Newpassword1!');
  await page.getByRole('button', { name: 'Reset password' }).click();
  await expect(page.getByRole('status')).toContainText('Password changed');
  expect(received.at(-1)).toEqual({
    token: 'valid-token',
    password: 'Newpassword1!',
  });
  await page.getByRole('main').getByRole('link', { name: 'Log in' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/reset-password?token=expired-token');
  await page.getByLabel('New password', { exact: true }).fill('Newpassword1!');
  await page.getByLabel('Confirm new password').fill('Newpassword1!');
  await page.getByRole('button', { name: 'Reset password' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'This reset link is not valid',
  );
});

test('login distinguishes disabled accounts and explains throttling', async ({
  page,
}) => {
  let disabled = true;
  await fakeBackend(page, '/auth/login', () =>
    disabled
      ? { status: 401, json: { code: 'ACCOUNT_DISABLED' } }
      : { status: 429, json: { code: 'RATE_LIMITED' } },
  );
  await page.goto('/login');
  await page.getByLabel('Email').fill('disabled@example.com');
  await page.getByLabel('Password').fill('old-password');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText(
    'Your account is disabled.',
  );
  disabled = false;
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Too many requests.');
});
