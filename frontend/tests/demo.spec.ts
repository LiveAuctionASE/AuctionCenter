import { test, expect, type Page } from '@playwright/test';
import { expectSignedOut, openSignedInTab } from './sessionTabs';
import { pngFile } from './lotHelpers';
// No page.route mocks here: these tests exercise the actual browser demo adapter.
async function switchAccount(page: Page, role: string) {
  await page
    .getByLabel('Demo account', { exact: true })
    .selectOption(`demo-${role}`);
  await page
    .getByRole('button', { name: 'Use demo account', exact: true })
    .click();
  await expect(
    page.getByRole('navigation', { name: 'Main navigation' }),
  ).toContainText(`Signed in as Demo ${role}`);
}
async function fillLogin(page: Page, email: string, password: string) {
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}
async function resetForm(page: Page, password = 'Changed123!') {
  await page.getByLabel('New password', { exact: true }).fill(password);
  await page.getByLabel('Confirm new password').fill(password);
  await page
    .getByRole('button', { name: 'Reset password', exact: true })
    .click();
}
async function openOutbox(page: Page) {
  await page
    .getByText('Demo tools and recovery outbox', { exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Demo recovery outbox' }),
  ).toBeVisible();
}

test('demo sessions share new tabs, reloads, account switching and logout', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await switchAccount(page, 'bidder');
  const other = await openSignedInTab(page, context, 'Demo bidder');
  await switchAccount(page, 'cataloguer');
  await expect(
    other.getByText('Signed in as Demo cataloguer', { exact: true }),
  ).toBeVisible();
  await other.getByRole('button', { name: 'Log out', exact: true }).click();
  await expectSignedOut(page, other);
  await page.reload();
  await expectSignedOut(page);
  const guest = await context.newPage();
  await guest.goto('/account');
  await expect(guest).toHaveURL(/\/login\?returnTo=%2Faccount$/);
});

test('a demo password change invalidates every shared tab', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await switchAccount(page, 'bidder');
  const other = await openSignedInTab(page, context, 'Demo bidder');
  const form = other.getByRole('form', {
    name: 'Change password',
    exact: true,
  });
  await form.getByLabel('Current password').fill('Demo1234!');
  await form.getByLabel('New password', { exact: true }).fill('Changed123!');
  await form.getByLabel('Confirm new password').fill('Changed123!');
  await form
    .getByRole('button', { name: 'Change password', exact: true })
    .click();
  await expectSignedOut(page, other);
});

test('website registration, login, account editing and password changes work without network API requests', async ({
  page,
}) => {
  const apiRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes(':3000/api')) apiRequests.push(request.url());
  });
  await page.goto('/register');
  await expect(
    page.getByText('Demo mode — no backend required', { exact: true }),
  ).toBeVisible();
  await page.getByLabel('Full name').fill('Website Tester');
  await page.getByLabel('Email', { exact: true }).fill('tester@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Example123!');
  await page.getByLabel('Confirm password').fill('Example123!');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Signed in as Website Tester')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Signed in as Website Tester')).toBeVisible();
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await page.goto('/login');
  await fillLogin(page, 'tester@example.com', 'incorrect');
  await expect(page.getByRole('alert')).toContainText(
    'Email or password is incorrect.',
  );
  await fillLogin(page, 'tester@example.com', 'Example123!');
  await page.goto('/account');
  const profile = page.getByRole('form', {
    name: 'Account details',
    exact: true,
  });
  await profile.getByLabel('Full name').fill('Updated Tester');
  await profile.getByLabel('Current password').fill('Example123!');
  await profile.getByRole('button', { name: 'Save account' }).click();
  await expect(profile.getByRole('status')).toContainText('Account updated');
  await page.reload();
  await expect(page.getByLabel('Full name')).toHaveValue('Updated Tester');
  const password = page.getByRole('form', {
    name: 'Change password',
    exact: true,
  });
  await password.getByLabel('Current password').fill('Example123!');
  await password
    .getByLabel('New password', { exact: true })
    .fill('Updated123!');
  await password.getByLabel('Confirm new password').fill('Updated123!');
  await password.getByRole('button', { name: 'Change password' }).click();
  await expect(page).toHaveURL(/login\?passwordChanged=1$/);
  await fillLogin(page, 'tester@example.com', 'Example123!');
  await expect(page.getByRole('alert')).toContainText(
    'Email or password is incorrect.',
  );
  await fillLogin(page, 'tester@example.com', 'Updated123!');
  await expect(page.getByText('Signed in as Updated Tester')).toBeVisible();
  const saved = await page.evaluate("localStorage.getItem('livebid.demo.v1')");
  expect(saved).not.toContain('Example123!');
  expect(saved).not.toContain('Updated123!');
  expect(apiRequests).toEqual([]);
});

test('website role switching supports approval, auction isolation, bidding, revocation and disputes', async ({
  page,
}) => {
  await page.goto('/');
  await switchAccount(page, 'bidder');
  await page.goto('/auctions/a1/lots/l1');
  await page
    .getByRole('checkbox', { name: 'I accept this auction’s terms' })
    .check();
  await page.getByRole('button', { name: 'Request approval' }).click();
  await expect(page.getByText('pending', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Place bid' })).toBeDisabled();
  await switchAccount(page, 'auction-manager');
  await page.goto('/management/auctions/a1');
  await page
    .getByRole('form', { name: 'Review bidder@demo.test' })
    .getByRole('button', { name: 'Save decision' })
    .click();
  await expect(
    page.getByText('bidder@demo.test — approved', { exact: true }),
  ).toBeVisible();
  await switchAccount(page, 'bidder');
  await page.goto('/auctions/a2/lots/l5');
  await expect(page.getByRole('button', { name: 'Place bid' })).toBeDisabled();
  await page.goto('/auctions/a1/lots/l1');
  await page.getByLabel('Your bid (€)').fill('2600');
  await page.getByRole('button', { name: 'Place bid' }).click();
  await expect(page.getByText('Bid accepted', { exact: true })).toBeVisible();
  await switchAccount(page, 'auction-manager');
  await page.goto('/management/auctions/a1');
  const review = page.getByRole('form', { name: 'Review bidder@demo.test' });
  await review
    .getByLabel('Reason (required for rejection or revocation)')
    .fill('Demo approval revoked.');
  await review.getByRole('button', { name: 'Save decision' }).click();
  await expect(
    page.getByText('bidder@demo.test — revoked', { exact: true }),
  ).toBeVisible();
  await switchAccount(page, 'bidder');
  await page.goto('/auctions/a1/lots/l1');
  await expect(page.getByRole('button', { name: 'Place bid' })).toBeDisabled();
  await page
    .getByLabel('Describe the dispute')
    .fill('Please review my registration.');
  await page.getByRole('button', { name: 'Submit dispute' }).click();
  await expect(page.getByText('Status: open', { exact: true })).toBeVisible();
  await switchAccount(page, 'auction-manager');
  await page.goto('/management/auctions/a1');
  await page
    .getByLabel('Resolution', { exact: true })
    .fill('Registration reviewed.');
  await page.getByRole('button', { name: 'Save resolution' }).click();
  await switchAccount(page, 'bidder');
  await page.goto('/auctions/a1');
  await expect(
    page.getByText('Resolution: Registration reviewed.', { exact: true }),
  ).toBeVisible();
});

test('website cataloguing and publication use the same persistent demo data', async ({
  page,
}) => {
  await page.goto('/');
  await switchAccount(page, 'cataloguer');
  await page.goto('/catalogue');
  await page.getByRole('tab', { name: /^Lots/ }).click();
  await page
    .getByRole('button', { name: 'Edit lot Draft lounge chair' })
    .click();
  const edit = page.getByRole('form', { name: 'Edit lot', exact: true });
  await edit.getByLabel('Title', { exact: true }).fill('Prepared lounge chair');
  await edit.getByLabel('Reserve price (€, optional)').fill('3333');
  await edit.getByLabel('Add photos').setInputFiles(pngFile('chair.png'));
  await expect(
    edit.getByRole('img', { name: 'Preview of photo 1' }),
  ).toBeVisible();
  await edit.getByLabel('Preparation status').selectOption('ready');
  await edit.getByRole('button', { name: 'Save lot' }).click();
  await expect(
    page.getByRole('heading', {
      name: '1. Prepared lounge chair',
      exact: true,
    }),
  ).toBeVisible();
  // Lots that are not published never appear in the public search.
  await page.goto('/lots?search=lounge');
  await expect(page.getByText('No lots match your search')).toBeVisible();
  await switchAccount(page, 'auction-manager');
  await page.goto('/management/auctions/a3');
  await page
    .getByLabel('Terms', { exact: true })
    .fill('Terms for the demo furniture auction.');
  await page.getByRole('button', { name: 'Save terms' }).click();
  await expect(page.getByText('Auction terms saved.')).toBeVisible();
  await expect(
    page.getByText('All publication checks passed.', { exact: false }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Publish auction', exact: true })
    .click();
  await expect(
    page.getByText('Auction published. It and its lots are now public.'),
  ).toBeVisible();
  await expect(page.locator('dt:text-is("Status") + dd')).toHaveText(
    'Published',
  );
  await page.goto('/lots?search=lounge');
  await expect(
    page.getByRole('link', { name: 'Prepared lounge chair' }),
  ).toBeVisible();
  await page.goto('/auctions/a3');
  await expect(
    page.getByRole('heading', { name: 'Prepared lounge chair', exact: true }),
  ).toBeVisible();
  // The uploaded photo is public; the hidden reserve is not.
  await page.getByRole('link', { name: 'Prepared lounge chair' }).click();
  await expect(
    page.getByRole('img', { name: 'Prepared lounge chair' }),
  ).toHaveAttribute('src', /^data:image\/jpeg/);
  await expect(page.getByText(/3,?333/)).toHaveCount(0);
});

test('managers save a staggered closing schedule and see what blocks publication', async ({
  page,
}) => {
  const status = page.locator('dt:text-is("Status") + dd');
  await page.goto('/auctions/a1');
  await expect(status).toHaveText('Open for bidding');
  await switchAccount(page, 'auction-manager');
  await page.goto('/management');
  const card = (title: string) =>
    page
      .getByRole('article')
      .filter({ hasText: title })
      .locator('.status-badge');
  await expect(card('Classic vehicles')).toHaveText('Open');
  await expect(card('Design furniture')).toHaveText('Draft');

  await page.goto('/management/auctions/a3');
  await expect(
    page
      .getByRole('list', { name: 'Before this auction can be published:' })
      .getByRole('listitem'),
  ).toHaveText([
    'Add the auction terms.',
    'Lot 1 (Draft lounge chair) is not marked ready.',
    'Lot 1 (Draft lounge chair) has no photo.',
  ]);
  await expect(
    page.getByRole('button', { name: 'Publish auction', exact: true }),
  ).toBeDisabled();

  // The first lot closes an hour after the auction starts (local time).
  const startsAt = await page
    .locator('dt:text-is("Starts") + dd time')
    .getAttribute('datetime');
  const first = await page.evaluate((iso) => {
    const date = new Date(Date.parse(iso!) + 3_600_000);
    const offset = date.getTimezoneOffset() * 60_000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
  }, startsAt);
  const form = page.getByRole('form', { name: 'Closing schedule' });
  const firstField = form.getByLabel('First lot closes at (your local time)');
  await firstField.fill(first);
  await form.getByLabel('Minutes between lots').fill('20');
  await form.getByRole('button', { name: 'Save closing schedule' }).click();
  await expect(
    page.getByText('Closing schedule saved. The lot closing times changed.'),
  ).toBeVisible();
  await page.reload();
  await expect(firstField).toHaveValue(first);
  await expect(form.getByLabel('Minutes between lots')).toHaveValue('20');
});

test('website admin changes roles and disables accounts while preserving the last admin', async ({
  page,
}) => {
  await page.goto('/');
  await switchAccount(page, 'admin');
  await page.goto('/admin');
  const bidder = page.getByRole('form', {
    name: 'Access for bidder@demo.test',
  });
  await bidder
    .getByRole('checkbox', { name: 'Cataloguer', exact: true })
    .check();
  await bidder.getByLabel('Account status').selectOption('disabled');
  await bidder.getByRole('button', { name: 'Save access' }).click();
  await expect(
    page
      .getByRole('form', { name: 'Access for bidder@demo.test' })
      .getByLabel('Account status'),
  ).toHaveValue('disabled');
  const admin = page.getByRole('form', { name: 'Access for admin@demo.test' });
  await admin.getByRole('checkbox', { name: 'Bidder', exact: true }).check();
  await admin
    .getByRole('checkbox', { name: 'Administrator', exact: true })
    .uncheck();
  await admin.getByRole('button', { name: 'Save access' }).click();
  await expect(admin.getByRole('alert')).toContainText(
    'Keep at least one active administrator.',
  );
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await page.goto('/login');
  await fillLogin(page, 'bidder@demo.test', 'Demo1234!');
  await expect(page.getByRole('alert')).toContainText(
    'Your account is disabled.',
  );
});

test('website recovery outbox supports password reset, single use and expired links', async ({
  page,
}) => {
  await page.goto('/forgot-password');
  await page.getByLabel('Email', { exact: true }).fill('bidder@demo.test');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await expect(
    page.getByText('Check your email', { exact: true }),
  ).toBeVisible();
  await openOutbox(page);
  const link = page.getByRole('link', {
    name: 'Open reset link for bidder@demo.test',
    exact: true,
  });
  const href = await link.getAttribute('href');
  await link.click();
  await resetForm(page);
  await expect(
    page.getByText('You can now log in with your new password.'),
  ).toBeVisible();
  await page.goto(href!);
  await resetForm(page);
  await expect(
    page.getByText('This reset link is not valid', { exact: true }),
  ).toBeVisible();
  await page.goto('/login');
  await fillLogin(page, 'bidder@demo.test', 'Changed123!');
  await expect(page.getByText('Signed in as Demo bidder')).toBeVisible();
  await page.goto('/forgot-password');
  await page.getByLabel('Email', { exact: true }).fill('bidder@demo.test');
  await page.getByRole('button', { name: 'Send reset link' }).click();
  await openOutbox(page);
  const expiredHref = await page
    .getByRole('link', {
      name: 'Open reset link for bidder@demo.test',
      exact: true,
    })
    .getAttribute('href');
  await page.getByRole('button', { name: 'Expire this reset link' }).click();
  await page.goto(expiredHref!);
  await resetForm(page);
  await expect(
    page.getByText('This reset link is not valid', { exact: true }),
  ).toBeVisible();
});

test('demo controls fit a mobile screen and can reset the browser data', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/login');
  await expect(page.getByLabel('Demo account', { exact: true })).toBeVisible();
  await openOutbox(page);
  expect(
    await page.evaluate(
      'document.documentElement.scrollWidth - window.innerWidth',
    ),
  ).toBeLessThanOrEqual(0);
  await page
    .getByRole('button', { name: 'Reset all demo data', exact: true })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Welcome to LiveBid', exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Demo account', { exact: true })).toBeVisible();
});

test('website auction managers create and edit draft auctions that cataloguers can prepare', async ({
  page,
}) => {
  await page.goto('/');
  await switchAccount(page, 'auction-manager');
  await page.goto('/management');
  await page.getByRole('link', { name: 'Create auction', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('Demo spring sale');
  await page.getByLabel('Description').fill('Created in demo mode.');
  await page.getByLabel('Starts at (your local time)').fill('2030-03-01T10:00');
  await page.getByLabel('Ends at (your local time)').fill('2030-03-01T18:00');
  await page.getByRole('button', { name: 'Create draft auction' }).click();
  await expect(
    page.getByText('Draft auction created.', { exact: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Edit details', exact: true }).click();
  await page.getByLabel('Title', { exact: true }).fill('Demo summer sale');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(
    page.getByText('Auction details saved.', { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Demo summer sale', level: 1 }),
  ).toBeVisible();
  await switchAccount(page, 'cataloguer');
  await page.goto('/catalogue');
  await expect(
    page
      .getByLabel('Auction', { exact: true })
      .getByRole('option', { name: 'Demo summer sale' }),
  ).toHaveCount(1);
});
