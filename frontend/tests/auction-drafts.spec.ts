import { test, expect, corsHeaders, type Page } from './fixtures';
import {
  makeUser,
  managedAuction,
  mockApi,
  sessionReply,
  type ApiRequest,
} from './apiMock';
import type { ManagedAuction } from '../src/types/access';

// A fixed time zone makes the local-time to UTC conversion predictable.
test.use({ timezoneId: 'Europe/Vienna' });

function draftsApi(initial: ManagedAuction[] = []) {
  let auctions = [...initial];
  return ({ path, method, body }: ApiRequest) => {
    if (path === '/auth/session')
      return sessionReply(makeUser(['auction-manager']));
    if (path === '/management/auctions' && method === 'GET')
      return { json: auctions };
    if (path === '/management/auctions' && method === 'POST') {
      const created = {
        ...body,
        id: 'a9',
        status: 'draft',
        lotCount: 0,
      } as ManagedAuction;
      auctions = [...auctions, created];
      return { status: 201, json: created };
    }
    const id = path.match(/^\/management\/auctions\/([^/]+)$/)?.[1];
    if (id && method === 'PATCH') {
      auctions = auctions.map((auction) =>
        auction.id === id ? { ...auction, ...body } : auction,
      );
      return { json: auctions.find((auction) => auction.id === id) };
    }
    if (/\/(registrations|disputes|lots)$/.test(path)) return { json: [] };
    if (path.endsWith('/publication-check'))
      return { json: { ready: false, problems: [{ code: 'NO_LOTS' }] } };
  };
}
const status = (page: Page) => page.locator('dt:text-is("Status") + dd');

async function fillAuction(
  page: Page,
  values: { title?: string; startsAt: string; endsAt: string },
) {
  await page
    .getByLabel('Title', { exact: true })
    .fill(values.title ?? 'Spring art sale');
  await page.getByLabel('Description').fill('Paintings and prints.');
  await page.getByLabel('Starts at (your local time)').fill(values.startsAt);
  await page.getByLabel('Ends at (your local time)').fill(values.endsAt);
}

test('managers create a draft auction that stays in the management list', async ({
  page,
}) => {
  const requests = await mockApi(page, draftsApi());
  await page.goto('/management');
  await expect(page.getByText('No auctions to manage.')).toBeVisible();
  await page.getByRole('link', { name: 'Create auction', exact: true }).click();
  await expect(page.getByText('Time zone: Europe/Vienna')).toHaveCount(2);
  await fillAuction(page, {
    startsAt: '2027-03-01T10:00',
    endsAt: '2027-03-01T18:30',
  });
  await page.getByRole('button', { name: 'Create draft auction' }).click();

  await expect(page).toHaveURL(/\/management\/auctions\/a9$/);
  await expect(
    page.getByText('Draft auction created.', { exact: true }),
  ).toBeVisible();
  await expect(status(page)).toHaveText('Draft');
  expect(requests.find((entry) => entry.method === 'POST')?.body).toEqual({
    title: 'Spring art sale',
    description: 'Paintings and prints.',
    startsAt: '2027-03-01T09:00:00.000Z',
    endsAt: '2027-03-01T17:30:00.000Z',
  });

  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Spring art sale', level: 1 }),
  ).toBeVisible();
  await expect(page.getByText('Draft auction created.')).toHaveCount(0);
  await page.getByRole('link', { name: 'Back to management' }).click();
  await expect(
    page.getByRole('link', { name: 'Manage Spring art sale' }),
  ).toBeVisible();
});

test('managers edit a draft with its saved values filled in', async ({
  page,
}) => {
  const requests = await mockApi(page, draftsApi([managedAuction]));
  await page.goto('/management/auctions/a1');
  await page.getByRole('link', { name: 'Edit details', exact: true }).click();
  const form = page.getByRole('form', { name: 'Edit auction', exact: true });
  await expect(form.getByLabel('Title', { exact: true })).toHaveValue(
    'Classic vehicles',
  );
  await expect(form.getByLabel('Description')).toHaveValue('Vehicles');
  await expect(form.getByLabel('Starts at (your local time)')).toHaveValue(
    '2027-01-15T11:00',
  );
  await expect(form.getByLabel('Ends at (your local time)')).toHaveValue(
    '2027-01-15T21:00',
  );
  await form.getByLabel('Title', { exact: true }).fill('Classic cars');
  await form.getByLabel('Ends at (your local time)').fill('2027-01-16T12:00');
  await form.getByRole('button', { name: 'Save changes' }).click();

  await expect(page).toHaveURL(/\/management\/auctions\/a1$/);
  await expect(
    page.getByText('Auction details saved.', { exact: true }),
  ).toBeVisible();
  const patch = requests.find((entry) => entry.method === 'PATCH');
  expect(patch?.path).toBe('/management/auctions/a1');
  expect(patch?.body).toEqual({
    title: 'Classic cars',
    description: 'Vehicles',
    // Unchanged, so sent back exactly as saved.
    startsAt: '2027-01-15T10:00:00Z',
    endsAt: '2027-01-16T11:00:00.000Z',
  });
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Classic cars', level: 1 }),
  ).toBeVisible();
});

test('the auction form requires every field and an end after the start', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const requests = await mockApi(page, draftsApi());
  await page.goto('/management/auctions/new');
  const submit = page.getByRole('button', { name: 'Create draft auction' });
  await submit.click();
  await expect(page.getByLabel('Title', { exact: true })).toBeFocused();
  for (const message of [
    'Enter a title.',
    'Enter a description.',
    'Enter a valid start time.',
    'Enter a valid end time.',
  ])
    await expect(page.getByText(message, { exact: true })).toBeVisible();

  for (const endsAt of ['2027-03-01T09:00', '2027-03-01T10:00']) {
    await fillAuction(page, { startsAt: '2027-03-01T10:00', endsAt });
    await submit.click();
    await expect(
      page.getByText('The end time must be after the start time.', {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByLabel('Ends at (your local time)')).toBeFocused();
  }
  expect(requests.filter((entry) => entry.method === 'POST')).toHaveLength(0);
  expect(
    await page.evaluate(
      'document.documentElement.scrollWidth - window.innerWidth',
    ),
  ).toBeLessThanOrEqual(0);
});

test('a failed save keeps the entered values and blocks double submission', async ({
  page,
}) => {
  await mockApi(page, draftsApi());
  let posts = 0;
  await page.route('**/api/management/auctions', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    posts += 1;
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fulfill({ status: 503, headers: corsHeaders, json: {} });
  });
  await page.goto('/management/auctions/new');
  await fillAuction(page, {
    startsAt: '2027-03-01T10:00',
    endsAt: '2027-03-01T18:30',
  });
  await page
    .getByRole('form', { name: 'Create auction', exact: true })
    .evaluate((form: HTMLFormElement) => {
      form.requestSubmit();
      form.requestSubmit();
    });

  await expect(page.getByRole('alert')).toContainText(
    'Something went wrong. Please try again.',
  );
  expect(posts).toBe(1);
  await expect(page).toHaveURL(/\/management\/auctions\/new$/);
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
    'Spring art sale',
  );
  await expect(page.getByLabel('Description')).toHaveValue(
    'Paintings and prints.',
  );
  await expect(page.getByLabel('Starts at (your local time)')).toHaveValue(
    '2027-03-01T10:00',
  );
  await expect(page.getByLabel('Ends at (your local time)')).toHaveValue(
    '2027-03-01T18:30',
  );
});

test('published auctions cannot be edited through the draft form', async ({
  page,
}) => {
  // The backend sends the lifecycle, so the status does not depend on today.
  const published = {
    ...managedAuction,
    status: 'published' as const,
    lifecycle: 'published' as const,
  };
  await mockApi(page, draftsApi([published]));
  await page.goto('/management/auctions/a1');
  await expect(status(page)).toHaveText('Published');
  await expect(page.getByRole('link', { name: 'Edit details' })).toHaveCount(0);
  await page.goto('/management/auctions/a1/edit');
  await expect(
    page.getByText(
      'Only draft auctions can be edited. This auction is published.',
    ),
  ).toBeVisible();
  await expect(page.getByRole('form', { name: 'Edit auction' })).toHaveCount(0);
});

test('a draft published by someone else in the meantime is not overwritten', async ({
  page,
}) => {
  await mockApi(page, (request) =>
    request.method === 'PATCH'
      ? { status: 409, json: { code: 'ALREADY_PUBLISHED' } }
      : draftsApi([managedAuction])(request),
  );
  await page.goto('/management/auctions/a1/edit');
  await page.getByLabel('Title', { exact: true }).fill('Classic cars');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'This auction has already been published, so it can no longer be changed.',
  );
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
    'Classic cars',
  );
});

test('guests and users without the manager role cannot open the auction forms', async ({
  page,
}) => {
  await page.goto('/management/auctions/new');
  await expect(page).toHaveURL(
    /\/login\?returnTo=%2Fmanagement%2Fauctions%2Fnew$/,
  );

  const requests = await mockApi(page, ({ path }) =>
    path === '/auth/session'
      ? sessionReply(makeUser(['bidder', 'cataloguer', 'admin']))
      : undefined,
  );
  for (const path of [
    '/management',
    '/management/auctions/new',
    '/management/auctions/a1/edit',
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole('heading', { name: 'Access denied', level: 1 }),
    ).toBeVisible();
    await expect(page.getByRole('form')).toHaveCount(0);
  }
  await expect(page.getByRole('link', { name: 'Manage auctions' })).toHaveCount(
    0,
  );
  expect(
    requests.filter((entry) => entry.path.startsWith('/management')),
  ).toHaveLength(0);
});

test('times around daylight-saving changes are never silently shifted', async ({
  page,
}) => {
  // 01:30 UTC on 31 October 2027 is the second 02:30 in Vienna; it also has seconds.
  const saved = {
    ...managedAuction,
    startsAt: '2027-10-31T01:30:30Z',
    endsAt: '2027-10-31T20:00:00Z',
  };
  const requests = await mockApi(page, draftsApi([saved]));
  await page.goto('/management/auctions/a1/edit');
  await page.getByLabel('Title', { exact: true }).fill('Night sale');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(
    page.getByText('Auction details saved.', { exact: true }),
  ).toBeVisible();
  // Changing only the title sends the saved times back unchanged.
  expect(requests.find((entry) => entry.method === 'PATCH')?.body).toEqual({
    title: 'Night sale',
    description: 'Vehicles',
    startsAt: '2027-10-31T01:30:30Z',
    endsAt: '2027-10-31T20:00:00Z',
  });

  await page.goto('/management/auctions/new');
  await fillAuction(page, {
    startsAt: '2027-03-28T02:30',
    endsAt: '2027-10-31T02:30',
  });
  await page.getByRole('button', { name: 'Create draft auction' }).click();
  await expect(
    page.getByText(
      'This time does not exist on this day because the clocks go forward. Choose another time.',
    ),
  ).toBeVisible();
  await expect(
    page.getByText(
      'This time happens twice on this day because the clocks go back. Choose another time.',
    ),
  ).toBeVisible();
  await expect(page.getByLabel('Starts at (your local time)')).toBeFocused();
  expect(requests.filter((entry) => entry.method === 'POST')).toHaveLength(0);
});

test('entries survive a session that ends during a save, so the manager can log in and retry', async ({
  page,
}) => {
  const manager = makeUser(['auction-manager']);
  let signedIn = true;
  let posts = 0;
  const drafts = draftsApi();
  const requests = await mockApi(page, (request) => {
    if (request.path === '/auth/session')
      return sessionReply(signedIn ? manager : null);
    if (request.path === '/auth/login') {
      signedIn = true;
      // Readable both as the user and as { accessToken, user }.
      return { json: { ...manager, accessToken: 'new-token', user: manager } };
    }
    if (request.path === '/management/auctions' && request.method === 'POST')
      if (++posts === 1) {
        signedIn = false;
        return { status: 401, json: { code: 'SESSION_ENDED' } };
      }
    return drafts(request);
  });
  await page.goto('/management/auctions/new');
  await fillAuction(page, {
    startsAt: '2027-03-01T10:00',
    endsAt: '2027-03-01T18:30',
  });
  await page.getByRole('button', { name: 'Create draft auction' }).click();

  await expect(page).toHaveURL(
    /\/login\?returnTo=%2Fmanagement%2Fauctions%2Fnew$/,
  );
  await page.getByLabel('Email', { exact: true }).fill('alex@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Example123!');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();

  await expect(page).toHaveURL(/\/management\/auctions\/new$/);
  await expect(
    page.getByText('Your entries were kept', { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
    'Spring art sale',
  );
  await expect(page.getByLabel('Description')).toHaveValue(
    'Paintings and prints.',
  );
  await expect(page.getByLabel('Starts at (your local time)')).toHaveValue(
    '2027-03-01T10:00',
  );
  await expect(page.getByLabel('Ends at (your local time)')).toHaveValue(
    '2027-03-01T18:30',
  );
  await page.getByRole('button', { name: 'Create draft auction' }).click();
  await expect(
    page.getByText('Draft auction created.', { exact: true }),
  ).toBeVisible();
  const created = requests.filter(
    (entry) => entry.method === 'POST' && entry.path === '/management/auctions',
  );
  expect(created).toHaveLength(2);
  expect(created[1].body).toEqual(created[0].body);

  // After a successful save the kept entries are gone.
  await page.goto('/management/auctions/new');
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('');
  await expect(page.getByText('Your entries were kept')).toHaveCount(0);
});
