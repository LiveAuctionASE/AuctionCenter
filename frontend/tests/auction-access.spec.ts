import { test, expect } from './fixtures';
import { makeUser, mockApi, registration, sessionReply } from './apiMock';
import type { AuctionRegistration, Dispute } from '../src/types/access';

test('terms and approval are required before a bid, and approval is auction-specific', async ({
  page,
}) => {
  let current: AuctionRegistration | null = null;
  const requests = await mockApi(page, ({ path, method, body }) => {
    if (path === '/auth/session') return sessionReply(makeUser());
    if (path === '/auctions/a1/registration' && method === 'POST') {
      current = registration;
      return { status: 201, json: current };
    }
    if (path === '/auctions/a1/registration') return { json: current };
    if (path === '/lots/l1/bids')
      return { status: 201, json: { id: 'b1', amount: body.amount } };
  });
  await page.goto('/auctions/a1/lots/l1');
  await expect(page.getByRole('button', { name: 'Place bid' })).toBeDisabled();
  await page.getByRole('button', { name: 'Request approval' }).click();
  await expect(page.getByRole('checkbox')).toBeFocused();
  expect(requests.filter((entry) => entry.method === 'POST')).toHaveLength(0);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Request approval' }).click();
  await expect(page.getByText('pending', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Place bid' })).toBeDisabled();
  expect(
    requests.find(
      (entry) =>
        entry.path.endsWith('/registration') && entry.method === 'POST',
    )?.body,
  ).toEqual({ termsVersion: 'v1', accepted: true });
  current = { ...registration, status: 'approved' };
  await page.getByRole('button', { name: 'Refresh approval status' }).click();
  await expect(page.getByRole('button', { name: 'Place bid' })).toBeEnabled();
  await page.getByLabel('Your bid (€)').fill('2501');
  await page.getByRole('button', { name: 'Place bid' }).click();
  await expect(page.getByRole('status')).toContainText('Bid accepted');
  expect(
    requests.find((entry) => entry.path === '/lots/l1/bids')?.body,
  ).toEqual({ amount: 2501 });
  await page.goto('/auctions/a2/lots/l5');
  await expect(page.getByRole('button', { name: 'Place bid' })).toBeDisabled();
  await expect(
    page.getByRole('button', { name: 'Request approval' }),
  ).toBeVisible();
});

for (const state of ['rejected', 'revoked', 'outdated'] as const) {
  test(`${state} registrations cannot bid`, async ({ page }) => {
    await mockApi(page, ({ path }) => {
      if (path === '/auth/session') return sessionReply(makeUser());
      if (path.endsWith('/registration'))
        return {
          json: {
            ...registration,
            status: state === 'outdated' ? 'approved' : state,
            termsVersion: state === 'outdated' ? 'v0' : 'v1',
          },
        };
    });
    await page.goto('/auctions/a1/lots/l1');
    await expect(
      page.getByRole('button', { name: 'Place bid' }),
    ).toBeDisabled();
    if (state === 'outdated')
      await expect(
        page.getByRole('button', { name: 'Request approval' }),
      ).toBeVisible();
  });
}

test('a server refusal never shows bid success', async ({ page }) => {
  await mockApi(page, ({ path }) => {
    if (path === '/auth/session') return sessionReply(makeUser());
    if (path.endsWith('/registration'))
      return { json: { ...registration, status: 'approved' } };
    if (path.endsWith('/bids')) return { status: 403 };
  });
  await page.goto('/auctions/a1/lots/l1');
  await page.getByLabel('Your bid (€)').fill('2600');
  await page.getByRole('button', { name: 'Place bid' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'You do not have permission',
  );
  await expect(page.getByText('Bid accepted', { exact: true })).toHaveCount(0);
});

test('bidders can raise a dispute and see its resolution', async ({ page }) => {
  let disputes: Dispute[] = [];
  await mockApi(page, ({ path, body }) => {
    if (path === '/auth/session') return sessionReply(makeUser());
    if (path.endsWith('/registration')) return { json: registration };
    if (path.endsWith('/disputes/mine')) return { json: disputes };
    if (path.endsWith('/disputes')) {
      const dispute: Dispute = {
        id: 'd1',
        userId: 'u1',
        bidderName: 'Alex',
        message: String(body.message),
        status: 'open',
      };
      disputes = [dispute];
      return { status: 201, json: dispute };
    }
  });
  await page.goto('/auctions/a1');
  await page
    .getByLabel('Describe the dispute')
    .fill('The lot description needs review.');
  await page.getByRole('button', { name: 'Submit dispute' }).click();
  await expect(page.getByText('Status: open', { exact: true })).toBeVisible();
  disputes = [
    {
      ...disputes[0],
      status: 'resolved',
      resolution: 'Description corrected.',
    },
  ];
  await page.getByRole('button', { name: 'Refresh approval status' }).click();
  await expect(
    page.getByText('Resolution: Description corrected.', { exact: true }),
  ).toBeVisible();
});
