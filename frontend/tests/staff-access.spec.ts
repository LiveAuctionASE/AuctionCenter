import { test, expect, type Page } from './fixtures';
import {
  makeUser,
  managedAuction,
  mockApi,
  registration,
  sessionReply,
} from './apiMock';
import type {
  CatalogueLot,
  ManagedAuction,
  AuctionRegistration,
  Dispute,
} from '../src/types/access';

test('administrators manage roles and account status', async ({ page }) => {
  const account = { ...makeUser(), id: 'u2', email: 'bidder@example.com' };
  const requests = await mockApi(page, ({ path, method, body, query }) => {
    if (path === '/auth/session') return sessionReply(makeUser(['admin']));
    if (path === '/admin/accounts')
      return {
        json: account.email.includes(query.search ?? '') ? [account] : [],
      };
    if (path === '/admin/accounts/u2' && method === 'PATCH') {
      Object.assign(account, body);
      return { json: account };
    }
  });
  await page.goto('/admin');
  const access = page.getByRole('form', {
    name: 'Access for bidder@example.com',
  });
  await access
    .getByRole('checkbox', { name: 'Cataloguer', exact: true })
    .check();
  await access.getByLabel('Account status').selectOption('disabled');
  await access.getByRole('button', { name: 'Save access' }).click();
  await expect(page.getByLabel('Account status')).toHaveValue('disabled');
  expect(requests.find((entry) => entry.method === 'PATCH')?.body).toEqual({
    roles: ['bidder', 'cataloguer'],
    status: 'disabled',
  });
  await page.getByLabel('Find account').fill('no match');
  await expect(page.getByText('No matching accounts.')).toBeVisible();
});

async function mockAccountDirectory(page: Page, count: number) {
  const accounts = Array.from({ length: count }, (_, index) => ({
    ...makeUser(),
    id: `account-${index + 1}`,
    name: `Account ${index + 1}`,
    email: `account-${index + 1}@example.com`,
  }));
  return mockApi(page, ({ path, query }) => {
    if (path === '/auth/session') return sessionReply(makeUser(['admin']));
    if (path === '/admin/accounts') {
      const matching = accounts.filter((account) =>
        account.name.includes(query.search ?? ''),
      );
      const limit = Number(query.limit);
      const offset = (Number(query.page) - 1) * limit;
      return { json: matching.slice(offset, offset + limit) };
    }
  });
}

test('administrators choose page sizes and paginate search results', async ({
  page,
}) => {
  await mockAccountDirectory(page, 55);
  await page.goto('/admin');
  const size = page.getByLabel('Accounts per page');
  const next = page.getByRole('button', { name: 'Next', exact: true });
  const previous = page.getByRole('button', { name: 'Previous', exact: true });
  await expect(size).toHaveValue('10');
  await expect(page.getByRole('form')).toHaveCount(10);
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(
    page.getByRole('heading', { name: 'Account 11', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Page 2', { exact: true })).toBeVisible();
  await previous.click();
  await expect(
    page.getByRole('heading', { name: 'Account 1', exact: true }),
  ).toBeVisible();
  await next.click();
  await expect(page.getByText('Page 2', { exact: true })).toBeVisible();
  await size.selectOption('20');
  await expect(page.getByRole('form')).toHaveCount(20);
  await expect(page.getByText('Page 1', { exact: true })).toBeVisible();
  await next.click();
  await expect(
    page.getByRole('heading', { name: 'Account 21', exact: true }),
  ).toBeVisible();
  await size.selectOption('50');
  await expect(page.getByRole('form')).toHaveCount(50);
  await expect(page.getByText('Page 1', { exact: true })).toBeVisible();
  await next.click();
  await expect(page.getByRole('form')).toHaveCount(5);
  await expect(next).toBeDisabled();
  await page.getByLabel('Find account').fill('Account 55');
  await expect(page.getByRole('form')).toHaveCount(1);
  await expect(
    page.getByRole('heading', { name: 'Account 55', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Page 1', { exact: true })).toBeVisible();
  await expect(size).toHaveValue('50');
  await expect(next).toBeDisabled();
});

for (const size of [10, 20, 50]) {
  test(`Next is disabled on an exactly full last page of ${size} accounts`, async ({
    page,
  }) => {
    await mockAccountDirectory(page, size * 2);
    await page.goto('/admin');
    await page.getByLabel('Accounts per page').selectOption(String(size));
    await expect(page.getByRole('form')).toHaveCount(size);
    const next = page.getByRole('button', { name: 'Next', exact: true });
    await expect(next).toBeEnabled();
    await next.click();
    await expect(page.getByText('Page 2', { exact: true })).toBeVisible();
    await expect(page.getByRole('form')).toHaveCount(size);
    await expect(next).toBeDisabled();
    await page.getByRole('button', { name: 'Previous', exact: true }).click();
    await expect(page.getByText('Page 1', { exact: true })).toBeVisible();
    await expect(next).toBeEnabled();
  });
}

test('search waits for typing to stop and resets to page one without intermediate requests', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-16T12:00:00Z') });
  const requests = await mockAccountDirectory(page, 55);
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('form')).toHaveCount(10);
  await expect(page.getByText('Page 2', { exact: true })).toBeVisible();
  await page.clock.pauseAt(new Date('2026-12-16T12:01:00Z'));
  requests.length = 0;
  const search = page.getByLabel('Find account');
  await search.fill('Account');
  await page.clock.runFor(200);
  await search.pressSequentially(' 5');
  await page.clock.runFor(299);
  // Session revalidation runs independently of directory search debouncing.
  const directoryRequests = () =>
    requests.filter(({ path }) => path === '/admin/accounts');
  expect(directoryRequests()).toHaveLength(0);
  await expect(page.getByText('Page 2', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Next', exact: true }),
  ).toBeDisabled();
  await page.clock.runFor(1);
  await expect(page.getByRole('form')).toHaveCount(7);
  await expect(page.getByText('Page 1', { exact: true })).toBeVisible();
  expect(directoryRequests().map(({ query }) => query)).toEqual([
    { search: 'Account 5', page: '1', limit: '10' },
  ]);
});

test('removing your own admin role redirects to a page allowed by your remaining roles', async ({
  page,
}) => {
  const account = makeUser(['admin', 'auction-manager']);
  const requests = await mockApi(page, ({ path, method, body }) => {
    if (path === '/auth/session') return sessionReply(account);
    if (path === '/admin/accounts') return { json: [account] };
    if (path === `/admin/accounts/${account.id}` && method === 'PATCH') {
      Object.assign(account, body);
      return { json: account };
    }
    if (path === '/management/auctions') return { json: [] };
  });

  await page.goto('/admin');
  const access = page.getByRole('form', {
    name: `Access for ${account.email}`,
  });
  await access
    .getByRole('checkbox', { name: 'Administrator', exact: true })
    .uncheck();
  await access.getByRole('button', { name: 'Save access' }).click();

  await expect(page).toHaveURL(/\/management$/);
  await expect(
    page.getByRole('heading', { name: 'Manage auctions', exact: true }),
  ).toBeVisible();
  expect(requests.find((entry) => entry.method === 'PATCH')?.body).toEqual({
    roles: ['auction-manager'],
    status: 'active',
  });
});

test('cataloguers create and edit prepared lots', async ({ page }) => {
  let lots: CatalogueLot[] = [];
  const requests = await mockApi(page, ({ path, method, body }) => {
    if (path === '/auth/session') return sessionReply(makeUser(['cataloguer']));
    if (path === '/catalogue/auctions') return { json: [managedAuction] };
    if (path === '/catalogue/lots' && method === 'GET') return { json: lots };
    if (path.startsWith('/catalogue/lots')) {
      const lot = { ...body, id: 'new-lot' } as CatalogueLot;
      lots = [lot];
      return { status: 201, json: lot };
    }
  });
  await page.goto('/catalogue');
  const create = page.getByRole('form', { name: 'Create lot', exact: true });
  await create.getByRole('button', { name: 'Save lot' }).click();
  await expect(create.getByLabel('Auction', { exact: true })).toBeFocused();
  await create.getByLabel('Auction', { exact: true }).selectOption('a1');
  await create.getByLabel('Lot number').fill('1');
  await create.getByLabel('Title', { exact: true }).fill('Prepared watch');
  await create.getByLabel('Description').fill('A carefully catalogued watch.');
  await create.getByLabel('Starting price (€)').fill('100');
  await create
    .getByLabel('Closes at (your local time)')
    .fill('2027-01-15T19:00');
  await create.getByLabel('Preparation status').selectOption('ready');
  await create.getByRole('button', { name: 'Save lot' }).click();
  await expect(
    page.getByRole('heading', { name: '1. Prepared watch', exact: true }),
  ).toBeVisible();
  expect(requests.find((entry) => entry.method === 'POST')?.body).toMatchObject(
    {
      auctionId: 'a1',
      lotNumber: 1,
      title: 'Prepared watch',
      startingPrice: 100,
      status: 'ready',
    },
  );
  await page.getByRole('button', { name: 'Edit Prepared watch' }).click();
  const edit = page.getByRole('form', { name: 'Edit lot', exact: true });
  await edit.getByLabel('Title', { exact: true }).fill('Updated watch');
  await edit.getByRole('button', { name: 'Save lot' }).click();
  await expect(
    page.getByRole('heading', { name: '1. Updated watch', exact: true }),
  ).toBeVisible();
  expect(requests.find((entry) => entry.method === 'PATCH')?.path).toBe(
    '/catalogue/lots/new-lot',
  );
});

function managementHandler() {
  let auction: ManagedAuction = managedAuction;
  let terms = { version: 'v1', text: 'Original terms.' };
  let registrations: AuctionRegistration[] = [registration];
  let disputes: Dispute[] = [
    {
      id: 'd1',
      userId: 'u1',
      bidderName: 'Alex',
      message: 'Please review this lot.',
      status: 'open',
    },
  ];
  return ({ path, method, body }: import('./apiMock').ApiRequest) => {
    if (path === '/auth/session')
      return sessionReply(makeUser(['auction-manager']));
    if (path === '/management/auctions') return { json: [auction] };
    if (path.endsWith('/terms')) {
      if (method === 'PUT') terms = { version: 'v2', text: String(body.text) };
      return { json: terms };
    }
    if (path.endsWith('/publish')) {
      auction = { ...auction, status: 'published' };
      return { json: auction };
    }
    if (path.endsWith('/registrations')) return { json: registrations };
    if (path.endsWith('/registrations/r1')) {
      registrations = [{ ...registration, ...body } as AuctionRegistration];
      return { json: registrations[0] };
    }
    if (path.endsWith('/disputes')) return { json: disputes };
    if (path.endsWith('/disputes/d1')) {
      disputes = [{ ...disputes[0], ...body } as Dispute];
      return { json: disputes[0] };
    }
  };
}
test('managers save terms, publish, review registrations, and resolve disputes', async ({
  page,
}) => {
  const requests = await mockApi(page, managementHandler());
  await page.goto('/management');
  await page.getByRole('link', { name: 'Manage Classic vehicles' }).click();
  const form = page.getByRole('form', { name: 'Auction terms', exact: true });
  await form
    .getByLabel('Terms', { exact: true })
    .fill('Updated auction terms.');
  await form.getByRole('button', { name: 'Save terms' }).click();
  await expect(page.getByLabel('Terms', { exact: true })).toHaveValue(
    'Updated auction terms.',
  );
  await page
    .getByRole('button', { name: 'Publish auction', exact: true })
    .click();
  await expect(
    page.getByText('Status: published', { exact: true }),
  ).toBeVisible();
  await page
    .getByRole('form', { name: 'Review alex@example.com' })
    .getByRole('button', { name: 'Save decision' })
    .click();
  await expect(
    page.getByText('alex@example.com — approved', { exact: true }),
  ).toBeVisible();
  const dispute = page.getByRole('form', { name: 'Resolve dispute d1' });
  await dispute
    .getByLabel('Resolution', { exact: true })
    .fill('Lot description corrected.');
  await dispute.getByRole('button', { name: 'Save resolution' }).click();
  await expect(
    page.getByText('Resolution: Lot description corrected.', { exact: true }),
  ).toBeVisible();
  expect(
    requests.find((entry) => entry.path.endsWith('/registrations/r1'))?.body,
  ).toEqual({ status: 'approved', reason: '' });
  expect(
    requests.find((entry) => entry.path.endsWith('/disputes/d1'))?.body,
  ).toEqual({ status: 'resolved', resolution: 'Lot description corrected.' });
});

test('staff mutation conflicts show errors without claiming success', async ({
  page,
}) => {
  await mockApi(page, ({ path, method }) => {
    if (path === '/auth/session') return sessionReply(makeUser(['admin']));
    if (path === '/admin/accounts') return { json: [makeUser(['admin'])] };
    if (method === 'PATCH') return { status: 409 };
  });
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Save access' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'conflicts with an existing record',
  );
  await expect(page.getByText('Changes saved.', { exact: true })).toHaveCount(
    0,
  );
});

test('account and staff forms fit a 375px screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await mockApi(page, ({ path }) => {
    if (path === '/auth/session')
      return sessionReply(
        makeUser(['bidder', 'cataloguer', 'auction-manager', 'admin']),
      );
    if (path === '/admin/accounts') return { json: [makeUser()] };
    if (path === '/catalogue/auctions' || path === '/management/auctions')
      return { json: [managedAuction] };
    if (
      path === '/catalogue/lots' ||
      path.endsWith('/registrations') ||
      path.endsWith('/disputes')
    )
      return { json: [] };
  });
  for (const [path, ready] of [
    ['/account', 'Save account'],
    ['/admin', 'Save access'],
    ['/catalogue', 'Save lot'],
    ['/management/auctions/a1', 'Publish auction'],
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole('button', { name: ready, exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        'document.documentElement.scrollWidth - window.innerWidth',
      ),
      path,
    ).toBeLessThanOrEqual(0);
  }
});
