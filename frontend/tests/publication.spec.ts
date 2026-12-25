import { expect, test, type Page } from './fixtures';
import {
  makeUser,
  managedAuction,
  mockApi,
  sessionReply,
  type ApiRequest,
} from './apiMock';
import type { Role } from '../src/types/auth';
import type {
  ManagedAuction,
  ManagedLot,
  PublicationCheck,
} from '../src/types/access';

// The auction runs from 11:00 to 21:00 Vienna time.
test.use({ timezoneId: 'Europe/Vienna' });

type Reply = { status?: number; json?: unknown };
// A manager's view of one draft auction with three lots, numbered out of order.
function managementApi(
  options: {
    roles?: Role[];
    check?: () => PublicationCheck;
    schedule?: () => Reply | undefined;
    publish?: () => Reply | undefined;
  } = {},
) {
  let auction: ManagedAuction = { ...managedAuction, lotCount: 3 };
  const lots: ManagedLot[] = [
    { id: 'l3', lotNumber: 3, title: 'Wall clock', status: 'ready' },
    { id: 'l1', lotNumber: 1, title: 'Lamp', status: 'ready' },
    { id: 'l2', lotNumber: 2, title: 'Mirror', status: 'draft' },
  ].map((lot) => ({ ...lot, closesAt: '2027-01-15T19:00:00Z' }) as ManagedLot);
  function saveSchedule(body: Record<string, unknown>) {
    const schedule = body as ManagedAuction['closingSchedule'] & object;
    const first = Date.parse(schedule.firstClosesAt);
    [...lots]
      .sort((a, b) => a.lotNumber - b.lotNumber)
      .forEach((lot, index) => {
        lot.closesAt = new Date(
          first + index * schedule.intervalMinutes * 60_000,
        ).toISOString();
      });
    auction = { ...auction, closingSchedule: schedule };
    return { json: auction };
  }
  function publish() {
    auction = { ...auction, status: 'published', lifecycle: 'published' };
    return { json: auction };
  }
  const reads: Record<string, () => Reply> = {
    '/auth/session': () =>
      sessionReply(makeUser(options.roles ?? ['auction-manager'])),
    '/management/auctions': () => ({ json: [auction] }),
    '/management/auctions/a1/lots': () => ({ json: lots }),
    '/management/auctions/a1/terms': () => ({
      json: { version: 'v1', text: 'Terms.' },
    }),
    '/management/auctions/a1/registrations': () => ({ json: [] }),
    '/management/auctions/a1/disputes': () => ({ json: [] }),
    '/management/auctions/a1/publication-check': () => ({
      json: options.check?.() ?? { ready: true, problems: [] },
    }),
  };
  return ({ path, method, body }: ApiRequest): Reply | undefined => {
    if (path.endsWith('/closing-schedule'))
      return options.schedule?.() ?? saveSchedule(body);
    if (path.endsWith('/publish') && method === 'POST')
      return options.publish?.() ?? publish();
    return reads[path]?.();
  };
}
const fact = (page: Page, label: string) =>
  page.locator(`dt:text-is("${label}") + dd`).first();
const scheduleForm = (page: Page) =>
  page.getByRole('form', { name: 'Closing schedule' });
const fieldError = (page: Page, text: string) =>
  page.locator('.field-error').filter({ hasText: text });
async function fillSchedule(page: Page, first: string, minutes: string) {
  const form = scheduleForm(page);
  await form.getByLabel('First lot closes at (your local time)').fill(first);
  await form.getByLabel('Minutes between lots').fill(minutes);
}
const publishButton = (page: Page) =>
  page.getByRole('button', { name: 'Publish auction', exact: true });
const scheduleRequests = (requests: ApiRequest[]) =>
  requests.filter((entry) => entry.path.endsWith('/closing-schedule'));

test('managers preview a staggered schedule in lot-number order, and it is saved in UTC and kept after reloading', async ({
  page,
}) => {
  const requests = await mockApi(page, managementApi());
  await page.goto('/management/auctions/a1');
  await expect(
    page.getByText(
      'Lots close one after another in lot-number order: the lowest lot number closes first.',
    ),
  ).toBeVisible();
  await expect(page.getByText('Time zone: Europe/Vienna')).toBeVisible();
  await expect(
    page.getByText('Enter the first closing time and the minutes between lots'),
  ).toBeVisible();

  await fillSchedule(page, '2027-01-15T18:00', '10');
  const preview = page
    .getByRole('list', { name: 'Closing order preview' })
    .getByRole('listitem');
  await expect(preview).toHaveText([
    'Lot 1: LampWill close 15 Jan 2027, 18:00 CETNow closes 15 Jan 2027, 20:00 CET',
    'Lot 2: MirrorWill close 15 Jan 2027, 18:10 CETNow closes 15 Jan 2027, 20:00 CET',
    'Lot 3: Wall clockWill close 15 Jan 2027, 18:20 CETNow closes 15 Jan 2027, 20:00 CET',
  ]);
  // The preview changes nothing until the schedule is saved.
  expect(scheduleRequests(requests)).toHaveLength(0);

  await page.getByRole('button', { name: 'Save closing schedule' }).click();
  await expect(
    page.getByText('Closing schedule saved. The lot closing times changed.'),
  ).toBeVisible();
  expect(scheduleRequests(requests).map((entry) => entry.body)).toEqual([
    { firstClosesAt: '2027-01-15T17:00:00.000Z', intervalMinutes: 10 },
  ]);

  await page.reload();
  const form = scheduleForm(page);
  await expect(
    form.getByLabel('First lot closes at (your local time)'),
  ).toHaveValue('2027-01-15T18:00');
  await expect(form.getByLabel('Minutes between lots')).toHaveValue('10');
  await expect(preview.nth(1)).toContainText(
    'Now closes 15 Jan 2027, 18:10 CET',
  );
});

test('invalid schedules show clear messages and are not saved', async ({
  page,
}) => {
  const requests = await mockApi(
    page,
    managementApi({
      schedule: () => ({
        status: 422,
        json: { code: 'CLOSING_TIME_OUTSIDE_AUCTION' },
      }),
    }),
  );
  await page.goto('/management/auctions/a1');
  const save = page.getByRole('button', { name: 'Save closing schedule' });
  await save.click();
  await expect(
    fieldError(page, 'Enter a valid closing time for the first lot.'),
  ).toBeVisible();
  await expect(
    fieldError(page, 'Enter a whole number of minutes, 1 or more.'),
  ).toBeVisible();
  await expect(
    scheduleForm(page).getByLabel('First lot closes at (your local time)'),
  ).toBeFocused();

  await fillSchedule(page, '2027-01-15T10:30', '0');
  await save.click();
  await expect(
    fieldError(
      page,
      'The first lot must close between 15 Jan 2027, 11:00 CET and 15 Jan 2027, 21:00 CET.',
    ),
  ).toBeVisible();
  await expect(
    fieldError(page, 'Enter a whole number of minutes, 1 or more.'),
  ).toBeVisible();

  await fillSchedule(page, '2027-01-15T20:50', '10');
  await expect(
    page.getByText(
      'Will close 15 Jan 2027, 21:10 CET (after the auction ends)',
    ),
  ).toBeVisible();
  await save.click();
  await expect(
    fieldError(
      page,
      'With 3 lots, the last lot would close after the auction ends (15 Jan 2027, 21:00 CET). Choose an earlier first closing time or a shorter interval.',
    ),
  ).toBeVisible();
  expect(scheduleRequests(requests)).toHaveLength(0);

  // The backend has the last word, and its refusal is shown.
  await fillSchedule(page, '2027-01-15T18:00', '10');
  await save.click();
  await expect(page.getByRole('alert')).toContainText(
    'The closing time must be within the auction schedule.',
  );
  await expect(page.getByText('Closing schedule saved.')).toHaveCount(0);
  expect(scheduleRequests(requests)).toHaveLength(1);
});

test('publication checks list what is missing, and publishing waits until the backend confirms everything', async ({
  page,
}) => {
  let check: PublicationCheck = {
    ready: false,
    problems: [
      { code: 'TERMS_MISSING' },
      { code: 'AUCTION_INFO_MISSING', field: 'description' },
      {
        code: 'LOT_NOT_READY',
        lot: { id: 'l2', lotNumber: 2, title: 'Mirror' },
      },
      {
        code: 'LOT_INFO_MISSING',
        field: 'photos',
        lot: { id: 'l3', lotNumber: 3, title: 'Wall clock' },
      },
      { code: 'SCHEDULE_OUTDATED' },
    ],
  };
  const requests = await mockApi(page, managementApi({ check: () => check }));
  await page.goto('/management/auctions/a1');
  await expect(fact(page, 'Status')).toHaveText('Draft');
  await expect(
    page
      .getByRole('list', { name: 'Before this auction can be published:' })
      .getByRole('listitem'),
  ).toHaveText([
    'Add the auction terms.',
    'Add the auction description.',
    'Lot 2 (Mirror) is not marked ready.',
    'Lot 3 (Wall clock) has no photo.',
    'Lots changed after the closing schedule was saved. Check the preview and save the schedule again.',
  ]);
  await expect(publishButton(page)).toBeDisabled();

  check = { ready: true, problems: [] };
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(
    page.getByText('All publication checks passed.', { exact: false }),
  ).toBeVisible();
  await publishButton(page).click();

  await expect(
    page.getByText('Auction published. It and its lots are now public.'),
  ).toBeVisible();
  await expect(fact(page, 'Status')).toHaveText('Published');
  await expect(publishButton(page)).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Edit details' })).toHaveCount(0);
  // The schedule of a published auction can only be read.
  await expect(scheduleForm(page)).toHaveCount(0);
  await expect(
    page.getByRole('list', { name: 'Closing order' }).getByRole('listitem'),
  ).toHaveText([
    'Lot 1: LampCloses 15 Jan 2027, 20:00 CET',
    'Lot 2: MirrorCloses 15 Jan 2027, 20:00 CET',
    'Lot 3: Wall clockCloses 15 Jan 2027, 20:00 CET',
  ]);
  expect(
    requests.filter((entry) => entry.path.endsWith('/publish')),
  ).toHaveLength(1);
});

test('refused and failed publications show errors and never claim success', async ({
  page,
}) => {
  let reply: Reply = {
    status: 409,
    json: {
      code: 'PUBLICATION_BLOCKED',
      problems: [
        {
          code: 'LOT_NOT_READY',
          lot: { id: 'l2', lotNumber: 2, title: 'Mirror' },
        },
      ],
    },
  };
  await mockApi(page, managementApi({ publish: () => reply }));
  await page.goto('/management/auctions/a1');
  await publishButton(page).click();
  const failure = page.getByRole('alert');
  await expect(failure).toContainText('The auction was not published');
  await expect(failure).toContainText(
    'The auction is not ready to publish. Fix the problems listed below.',
  );
  await expect(
    page.getByText('Lot 2 (Mirror) is not marked ready.'),
  ).toBeVisible();
  await expect(publishButton(page)).toBeDisabled();
  await expect(fact(page, 'Status')).toHaveText('Draft');

  for (const [next, message] of [
    [
      { status: 409, json: { code: 'ALREADY_PUBLISHED' } },
      'This auction has already been published, so it can no longer be changed.',
    ],
    [{ status: 503, json: {} }, 'Something went wrong. Please try again.'],
  ] as const) {
    reply = next;
    await page.getByRole('button', { name: 'Check again' }).click();
    await publishButton(page).click();
    await expect(page.getByRole('alert')).toContainText(message);
    await expect(publishButton(page)).toBeEnabled();
    await expect(fact(page, 'Status')).toHaveText('Draft');
  }
  await expect(page.getByText('Auction published.')).toHaveCount(0);
});

test('checking again and saving keep entries that were not saved yet', async ({
  page,
}) => {
  let check: PublicationCheck = {
    ready: false,
    problems: [{ code: 'TERMS_MISSING' }],
  };
  let checkFails = false;
  const api = managementApi({ check: () => check });
  const requests = await mockApi(page, (request) =>
    checkFails && request.path.endsWith('/publication-check')
      ? { status: 503, json: {} }
      : api(request),
  );
  await page.goto('/management/auctions/a1');
  const terms = page
    .getByRole('form', { name: 'Auction terms' })
    .getByLabel('Terms');
  const first = scheduleForm(page).getByLabel(
    'First lot closes at (your local time)',
  );
  await fillSchedule(page, '2027-01-15T18:00', '10');
  await terms.fill('Revised terms.');

  check = {
    ready: false,
    problems: [{ code: 'AUCTION_INFO_MISSING', field: 'description' }],
  };
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page.getByText('Add the auction description.')).toBeVisible();
  await expect(page.getByText('Add the auction terms.')).toHaveCount(0);
  await expect(first).toHaveValue('2027-01-15T18:00');
  await expect(
    scheduleForm(page).getByLabel('Minutes between lots'),
  ).toHaveValue('10');
  await expect(terms).toHaveValue('Revised terms.');
  await expect(page.getByText('Checked again.')).toBeVisible();

  // Saving one form keeps what was typed in the other.
  await page.getByRole('button', { name: 'Save terms' }).click();
  await expect(page.getByText('Auction terms saved.')).toBeVisible();
  await expect(first).toHaveValue('2027-01-15T18:00');
  await terms.fill('Newer terms.');
  await page.getByRole('button', { name: 'Save closing schedule' }).click();
  await expect(
    page.getByText('Closing schedule saved. The lot closing times changed.'),
  ).toBeVisible();
  await expect(terms).toHaveValue('Newer terms.');
  expect(
    requests
      .filter(
        (entry) => entry.method === 'PUT' && entry.path.endsWith('/terms'),
      )
      .map((entry) => entry.body),
  ).toEqual([{ text: 'Revised terms.' }]);

  // If the page cannot be loaded again, it says so and keeps the entries.
  checkFails = true;
  await page.getByRole('button', { name: 'Check again' }).click();
  const outdated = page
    .getByRole('alert')
    .filter({ hasText: 'This page could not be updated' });
  await expect(outdated).toBeVisible();
  await expect(page.getByText('Checked again.')).toHaveCount(0);
  await expect(terms).toHaveValue('Newer terms.');
  checkFails = false;
  await outdated.getByRole('button', { name: 'Try again' }).click();
  await expect(outdated).toHaveCount(0);
  await expect(terms).toHaveValue('Newer terms.');
});

test('the management list shows the lifecycle state the backend sends', async ({
  page,
}) => {
  const states = ['draft', 'published', 'open', 'closing', 'closed'] as const;
  await mockApi(page, ({ path }) => {
    if (path === '/auth/session')
      return sessionReply(makeUser(['auction-manager']));
    if (path === '/management/auctions')
      return {
        json: states.map((lifecycle, index) => ({
          ...managedAuction,
          id: `a${index}`,
          title: `Auction ${lifecycle}`,
          status: lifecycle === 'draft' ? 'draft' : 'published',
          lifecycle,
        })),
      };
  });
  await page.goto('/management');
  await expect(page.getByRole('article').locator('.status-badge')).toHaveText([
    'Draft',
    'Published',
    'Open',
    'Closing',
    'Closed',
  ]);
});

test('a manager whose role was removed cannot save a schedule or publish', async ({
  page,
}) => {
  const forbidden = { status: 403, json: { code: 'FORBIDDEN' } };
  await mockApi(
    page,
    managementApi({ schedule: () => forbidden, publish: () => forbidden }),
  );
  await page.goto('/management/auctions/a1');
  await fillSchedule(page, '2027-01-15T18:00', '10');
  await page.getByRole('button', { name: 'Save closing schedule' }).click();
  await expect(scheduleForm(page).getByRole('alert')).toContainText(
    'You do not have permission for this action.',
  );
  await publishButton(page).click();
  await expect(
    page
      .getByRole('alert')
      .filter({ hasText: 'The auction was not published' }),
  ).toContainText('You do not have permission for this action.');
  await expect(page.getByText(/saved\.|published\./)).toHaveCount(0);
});

for (const roles of [[], ['cataloguer'], ['bidder', 'admin']] as Role[][]) {
  test(`users with roles [${roles.join(', ')}] cannot open scheduling or publication`, async ({
    page,
  }) => {
    const requests = await mockApi(page, (request) =>
      request.path === '/auth/session'
        ? sessionReply(roles.length ? makeUser(roles) : null)
        : managementApi()(request),
    );
    await page.goto('/management/auctions/a1');
    if (roles.length)
      await expect(
        page.getByRole('heading', { name: 'Access denied' }),
      ).toBeVisible();
    else await expect(page).toHaveURL(/\/login\?returnTo=/);
    await expect(
      page.getByRole('form', { name: 'Closing schedule' }),
    ).toHaveCount(0);
    await expect(publishButton(page)).toHaveCount(0);
    expect(
      requests.filter((entry) => entry.path.startsWith('/management')),
    ).toHaveLength(0);
  });
}

test.describe('on a 375px wide screen', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('the schedule preview and publication checks fit the screen', async ({
    page,
  }) => {
    await mockApi(
      page,
      managementApi({
        check: () => ({ ready: false, problems: [{ code: 'TERMS_MISSING' }] }),
      }),
    );
    await page.goto('/management/auctions/a1');
    await fillSchedule(page, '2027-01-15T18:00', '10');
    await expect(
      page.getByRole('list', { name: 'Closing order preview' }),
    ).toBeVisible();
    const overflow = Number(
      await page.evaluate(
        'document.documentElement.scrollWidth - window.innerWidth',
      ),
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
