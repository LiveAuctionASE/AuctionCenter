import { test, expect, corsHeaders, type Page } from './fixtures';
import {
  makeUser,
  managedAuction,
  mockApi,
  sessionReply,
  type ApiRequest,
} from './apiMock';
import {
  catalogueApi,
  draftLot,
  fillLot,
  mockPhotoUploads,
  pngFile,
} from './lotHelpers';
import type { CatalogueLot, LotPhoto } from '../src/types/access';

// A fixed time zone makes local closing times and their UTC values predictable.
test.use({ timezoneId: 'Europe/Vienna' });

const photoOrder = (page: Page) =>
  page
    .locator('[data-photo-id]')
    .evaluateAll((items) =>
      items.map((item) => (item as HTMLElement).dataset.photoId),
    );

// A cataloguer's backend whose session can be ended by a test and restored by
// logging in again.
function endingSession(uploaded: LotPhoto[], initial: CatalogueLot[] = []) {
  const cataloguer = makeUser(['cataloguer']);
  const session = { signedIn: true };
  const catalogue = catalogueApi(uploaded, initial);
  const handler = (request: ApiRequest) => {
    if (request.path === '/auth/session')
      return sessionReply(session.signedIn ? cataloguer : null);
    if (request.path === '/auth/login') {
      session.signedIn = true;
      // Readable both as the user and as { accessToken, user }.
      return {
        json: { ...cataloguer, accessToken: 'new-token', user: cataloguer },
      };
    }
    return catalogue(request);
  };
  return { session, handler };
}
async function logInAgain(page: Page) {
  await page.getByLabel('Email', { exact: true }).fill('alex@example.com');
  await page.getByLabel('Password', { exact: true }).fill('Example123!');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}

test('cataloguers create a lot with estimates, a hidden reserve and ordered photos', async ({
  page,
}) => {
  const uploaded: LotPhoto[] = [];
  const requests = await mockApi(page, catalogueApi(uploaded));
  await mockPhotoUploads(page, { uploaded });
  await page.goto('/catalogue');
  const form = page.getByRole('form', { name: 'Create lot', exact: true });
  await fillLot(form, { reservePrice: '180' });
  const reserveHint =
    'Hidden from bidders. The lot is not sold below this price.';
  await expect(form.getByText(reserveHint)).toBeVisible();
  await expect(
    form.getByLabel('Reserve price (€, optional)'),
  ).toHaveAccessibleDescription(reserveHint);
  await form
    .getByLabel('Add photos')
    .setInputFiles([
      pngFile('front.png'),
      pngFile('back.png'),
      pngFile('detail.png'),
    ]);
  await expect(
    form.getByRole('img', { name: /^Preview of photo/ }),
  ).toHaveCount(3);
  expect(await photoOrder(page)).toEqual(['photo-1', 'photo-2', 'photo-3']);

  await form.getByRole('button', { name: 'Move up photo 3' }).click();
  expect(await photoOrder(page)).toEqual(['photo-1', 'photo-3', 'photo-2']);
  await expect(
    form.getByRole('button', { name: 'Move up photo 2' }),
  ).toBeFocused();
  await form.getByRole('button', { name: 'Remove photo 1' }).click();
  expect(await photoOrder(page)).toEqual(['photo-3', 'photo-2']);
  await expect(
    form.getByRole('radio', { name: 'Main photo (photo 1)' }),
  ).toBeChecked();
  await form.getByRole('radio', { name: 'Main photo (photo 2)' }).check();
  await form.getByLabel('Preparation status').selectOption('ready');
  await form.getByRole('button', { name: 'Save lot' }).click();

  await expect(page.getByText('Lot saved.', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: '1. Prepared watch', exact: true }),
  ).toBeVisible();
  expect(requests.find((entry) => entry.method === 'POST')?.body).toEqual({
    auctionId: 'a1',
    lotNumber: 1,
    title: 'Prepared watch',
    description: 'A carefully catalogued watch.',
    conditionReport: 'Small scratch on the case.',
    startingPrice: 100,
    estimateLow: 150,
    estimateHigh: 250,
    reservePrice: 180,
    closesAt: '2027-01-15T18:00:00.000Z',
    status: 'ready',
    photoIds: ['photo-3', 'photo-2'],
    mainPhotoId: 'photo-2',
  });

  await page.reload();
  await page.getByRole('tab', { name: /^Lots/ }).click();
  await page.getByRole('button', { name: 'Edit lot Prepared watch' }).click();
  const edit = page.getByRole('form', { name: 'Edit lot', exact: true });
  await expect(edit.getByLabel('Condition report')).toHaveValue(
    'Small scratch on the case.',
  );
  await expect(edit.getByLabel('Lower estimate (€)')).toHaveValue('150');
  await expect(edit.getByLabel('Upper estimate (€)')).toHaveValue('250');
  await expect(edit.getByLabel('Reserve price (€, optional)')).toHaveValue(
    '180',
  );
  await expect(edit.getByLabel('Closes at (your local time)')).toHaveValue(
    '2027-01-15T19:00',
  );
  expect(await photoOrder(page)).toEqual(['photo-3', 'photo-2']);
  await expect(
    edit.getByRole('radio', { name: 'Main photo (photo 2)' }),
  ).toBeChecked();
  await edit.getByLabel('Reserve price (€, optional)').fill('');
  await edit.getByRole('button', { name: 'Save lot' }).click();
  await expect(page.getByText('Lot saved.', { exact: true })).toBeVisible();
  const patch = requests.find((entry) => entry.method === 'PATCH');
  expect(patch?.path).toBe('/catalogue/lots/lot-1');
  expect(patch?.body).toMatchObject({
    reservePrice: null,
    photoIds: ['photo-3', 'photo-2'],
    mainPhotoId: 'photo-2',
  });
});

test('the lot editor checks required fields, money, estimates, lot numbers and the schedule', async ({
  page,
}) => {
  const requests = await mockApi(page, catalogueApi([], [draftLot]));
  await page.goto('/catalogue');
  const form = page.getByRole('form', { name: 'Create lot', exact: true });
  const save = form.getByRole('button', { name: 'Save lot' });
  const error = (text: string) => form.getByText(text, { exact: true });
  await save.click();
  await expect(form.getByLabel('Auction', { exact: true })).toBeFocused();
  for (const text of [
    'Select an auction.',
    'Enter a positive whole lot number.',
    'Enter a title.',
    'Enter a description.',
    'Enter a condition report.',
    'Enter a valid closing time.',
  ])
    await expect(error(text)).toBeVisible();
  await expect(
    error('Enter an amount of at least €0.01 with at most two decimal places.'),
  ).toHaveCount(3);

  await fillLot(form, {
    lotNumber: '1',
    startingPrice: '100.555',
    estimateLow: '300',
    estimateHigh: '200',
    closesAt: '2027-01-16T10:00',
  });
  await save.click();
  await expect(error('Lot 1 is already used in this auction.')).toBeVisible();
  await expect(form.getByLabel('Lot number')).toBeFocused();
  await expect(
    error('Enter an amount of at least €0.01 with at most two decimal places.'),
  ).toBeVisible();
  await expect(
    error('The lower estimate cannot be higher than the upper estimate.'),
  ).toBeVisible();
  await expect(
    error(
      'Choose a closing time between 15 Jan 2027, 11:00 CET and 15 Jan 2027, 21:00 CET.',
    ),
  ).toBeVisible();

  await fillLot(form, { lotNumber: '2', reservePrice: '50' });
  await form.getByLabel('Preparation status').selectOption('ready');
  await save.click();
  await expect(
    error('The reserve cannot be lower than the starting price.'),
  ).toBeVisible();
  await expect(
    error('Add at least one photo before marking the lot ready.'),
  ).toBeVisible();
  expect(requests.filter((entry) => entry.method === 'POST')).toHaveLength(0);
});

test('rejected or failed photo uploads and failed saves keep the entered information', async ({
  page,
}) => {
  await mockApi(page, (request) =>
    request.method === 'POST' && request.path === '/catalogue/lots'
      ? { status: 503, json: {} }
      : catalogueApi([])(request),
  );
  const { received } = await mockPhotoUploads(page, {
    failNames: ['broken.png'],
  });
  await page.goto('/catalogue');
  const form = page.getByRole('form', { name: 'Create lot', exact: true });
  await fillLot(form);
  await form.getByLabel('Add photos').setInputFiles([
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hi') },
    {
      name: 'huge.png',
      mimeType: 'image/png',
      buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
    },
    pngFile('broken.png'),
    pngFile('good.png'),
  ]);
  const problems = form.getByRole('alert');
  await expect(problems).toContainText('notes.txt is not a JPEG, PNG or WebP');
  await expect(problems).toContainText('huge.png is larger than 5 MB.');
  await expect(problems).toContainText(
    'broken.png could not be uploaded. Something went wrong. Please try again.',
  );
  await expect(
    form.getByRole('img', { name: /^Preview of photo/ }),
  ).toHaveCount(1);
  expect(received).toEqual(['broken.png', 'good.png']);

  await form.getByRole('button', { name: 'Save lot' }).click();
  await expect(form.getByText('Action failed', { exact: true })).toBeVisible();
  await expect(form.getByLabel('Title', { exact: true })).toHaveValue(
    'Prepared watch',
  );
  await expect(form.getByLabel('Condition report')).toHaveValue(
    'Small scratch on the case.',
  );
  await expect(
    form.getByRole('img', { name: /^Preview of photo/ }),
  ).toHaveCount(1);
});

test('a lot keeps at most ten photos', async ({ page }) => {
  await mockApi(page, catalogueApi([]));
  const { received } = await mockPhotoUploads(page);
  await page.goto('/catalogue');
  const form = page.getByRole('form', { name: 'Create lot', exact: true });
  await form
    .getByLabel('Add photos')
    .setInputFiles(
      Array.from({ length: 11 }, (_, index) => pngFile(`photo-${index}.png`)),
    );
  await expect(form.getByRole('alert')).toContainText(
    'A lot can have at most 10 photos.',
  );
  await expect(
    form.getByRole('img', { name: /^Preview of photo/ }),
  ).toHaveCount(10);
  expect(received).toHaveLength(10);
});

test('published lots cannot be changed through the draft editor', async ({
  page,
}) => {
  const published = {
    ...draftLot,
    id: 'lot-2',
    lotNumber: 2,
    title: 'Sold clock',
    status: 'published' as const,
  };
  await mockApi(page, (request) =>
    request.method === 'PATCH'
      ? { status: 409, json: { code: 'LOT_NOT_EDITABLE' } }
      : catalogueApi([], [draftLot, published])(request),
  );
  await page.goto('/catalogue?tab=lots');
  await expect(
    page.getByRole('heading', { name: '2. Sold clock', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Edit lot Sold clock' }),
  ).toHaveCount(0);
  await page.getByRole('tab', { name: /^Lots/ }).click();
  await page.getByRole('button', { name: 'Edit lot Prepared watch' }).click();
  const edit = page.getByRole('form', { name: 'Edit lot', exact: true });
  await edit.getByLabel('Title', { exact: true }).fill('Changed watch');
  await edit.getByRole('button', { name: 'Save lot' }).click();
  await expect(edit.getByRole('alert')).toContainText(
    'This lot has been published, so it can no longer be changed here.',
  );
  await expect(edit.getByLabel('Title', { exact: true })).toHaveValue(
    'Changed watch',
  );
});

test('lot closing times around daylight-saving changes are never silently shifted', async ({
  page,
}) => {
  // 01:30:30 UTC on 31 October 2027 is the second 02:30 in Vienna.
  const nightAuction = {
    ...managedAuction,
    startsAt: '2027-10-30T08:00:00Z',
    endsAt: '2027-11-01T20:00:00Z',
  };
  const nightLot = { ...draftLot, closesAt: '2027-10-31T01:30:30Z' };
  const requests = await mockApi(
    page,
    catalogueApi([], [nightLot], [nightAuction]),
  );
  await page.goto('/catalogue');
  await page.getByRole('tab', { name: /^Lots/ }).click();
  await page.getByRole('button', { name: 'Edit lot Prepared watch' }).click();
  await expect(page).toHaveURL(/\/catalogue\?lot=lot-1$/);
  const edit = page.getByRole('form', { name: 'Edit lot', exact: true });
  await edit.getByLabel('Title', { exact: true }).fill('Night watch');
  await edit.getByRole('button', { name: 'Save lot' }).click();
  await expect(page.getByText('Lot saved.', { exact: true })).toBeVisible();
  // Changing only the title sends the saved closing time back unchanged.
  expect(
    requests.find((entry) => entry.method === 'PATCH')?.body,
  ).toMatchObject({ title: 'Night watch', closesAt: '2027-10-31T01:30:30Z' });

  await page.getByRole('tab', { name: 'Create lot', exact: true }).click();
  const form = page.getByRole('form', { name: 'Create lot', exact: true });
  const closesAt = form.getByLabel('Closes at (your local time)');
  await fillLot(form, { lotNumber: '2', closesAt: '2027-10-31T02:30' });
  await form.getByRole('button', { name: 'Save lot' }).click();
  await expect(
    form.getByText(
      'This time happens twice on this day because the clocks go back. Choose another time.',
    ),
  ).toBeVisible();
  await expect(closesAt).toBeFocused();
  await closesAt.fill('2027-03-28T02:30');
  await form.getByRole('button', { name: 'Save lot' }).click();
  await expect(
    form.getByText(
      'This time does not exist on this day because the clocks go forward. Choose another time.',
    ),
  ).toBeVisible();
  expect(requests.filter((entry) => entry.method === 'POST')).toHaveLength(0);
});

test('entries and photos survive a session that ends during a save, so the cataloguer can log in and retry', async ({
  page,
}) => {
  let patches = 0;
  const uploaded: LotPhoto[] = [];
  const { session, handler } = endingSession(uploaded, [draftLot]);
  const requests = await mockApi(page, (request) => {
    if (request.method === 'PATCH' && ++patches === 1) {
      session.signedIn = false;
      return { status: 401, json: { code: 'SESSION_ENDED' } };
    }
    return handler(request);
  });
  await mockPhotoUploads(page, { uploaded });
  await page.goto('/catalogue');
  await page.getByRole('tab', { name: /^Lots/ }).click();
  await page.getByRole('button', { name: 'Edit lot Prepared watch' }).click();
  const edit = page.getByRole('form', { name: 'Edit lot', exact: true });
  await edit.getByLabel('Title', { exact: true }).fill('Restored watch');
  await edit.getByLabel('Reserve price (€, optional)').fill('120');
  await edit
    .getByLabel('Add photos')
    .setInputFiles([pngFile('front.png'), pngFile('back.png')]);
  await expect(
    edit.getByRole('img', { name: /^Preview of photo/ }),
  ).toHaveCount(2);
  await edit.getByRole('radio', { name: 'Main photo (photo 2)' }).check();
  await edit.getByRole('button', { name: 'Save lot' }).click();

  await expect(page).toHaveURL(/\/login\?returnTo=%2Fcatalogue%3Flot%3Dlot-1$/);
  await logInAgain(page);

  await expect(page).toHaveURL(/\/catalogue\?lot=lot-1$/);
  const again = page.getByRole('form', { name: 'Edit lot', exact: true });
  await expect(
    again.getByText('Your entries were kept', { exact: true }),
  ).toBeVisible();
  await expect(again.getByLabel('Title', { exact: true })).toHaveValue(
    'Restored watch',
  );
  await expect(again.getByLabel('Reserve price (€, optional)')).toHaveValue(
    '120',
  );
  expect(await photoOrder(page)).toEqual(['photo-1', 'photo-2']);
  await expect(
    again.getByRole('radio', { name: 'Main photo (photo 2)' }),
  ).toBeChecked();
  await again.getByRole('button', { name: 'Save lot' }).click();
  await expect(page.getByText('Lot saved.', { exact: true })).toBeVisible();
  const saves = requests.filter((entry) => entry.method === 'PATCH');
  expect(saves).toHaveLength(2);
  expect(saves[1].body).toEqual(saves[0].body);
  expect(saves[1].body).toMatchObject({
    title: 'Restored watch',
    reservePrice: 120,
    closesAt: '2027-01-15T18:00:00Z',
    photoIds: ['photo-1', 'photo-2'],
    mainPhotoId: 'photo-2',
  });

  // After a successful save the kept entries are gone.
  await page.getByRole('tab', { name: /^Lots/ }).click();
  await page.getByRole('button', { name: 'Edit lot Restored watch' }).click();
  await expect(
    page.getByRole('form', { name: 'Edit lot', exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Your entries were kept')).toHaveCount(0);
});

test('entries and uploaded photos survive a session that ends during a photo upload', async ({
  page,
}) => {
  const uploaded: LotPhoto[] = [];
  const { session, handler } = endingSession(uploaded);
  const requests = await mockApi(page, handler);
  await mockPhotoUploads(page, { uploaded });
  // The session has ended when the second photo is uploaded.
  let ended = false;
  await page.route('**/api/catalogue/photos', async (route) => {
    const body = route.request().postData() ?? '';
    if (ended || !body.includes('filename="back.png"')) return route.fallback();
    ended = true;
    session.signedIn = false;
    await route.fulfill({
      status: 401,
      headers: corsHeaders,
      json: { code: 'SESSION_ENDED' },
    });
  });
  await page.goto('/catalogue');
  const form = page.getByRole('form', { name: 'Create lot', exact: true });
  await fillLot(form, { title: 'Kept watch', reservePrice: '180' });
  await form.getByLabel('Add photos').setInputFiles(pngFile('front.png'));
  await expect(
    form.getByRole('img', { name: 'Preview of photo 1' }),
  ).toBeVisible();
  await form.getByLabel('Add photos').setInputFiles(pngFile('back.png'));

  await expect(page).toHaveURL(/\/login\?returnTo=%2Fcatalogue$/);
  await logInAgain(page);
  await expect(page).toHaveURL(/\/catalogue$/);
  const again = page.getByRole('form', { name: 'Create lot', exact: true });
  await expect(
    again.getByText('Your entries were kept', { exact: true }),
  ).toBeVisible();
  await expect(again.getByLabel('Auction', { exact: true })).toHaveValue('a1');
  await expect(again.getByLabel('Title', { exact: true })).toHaveValue(
    'Kept watch',
  );
  await expect(again.getByLabel('Reserve price (€, optional)')).toHaveValue(
    '180',
  );
  expect(await photoOrder(page)).toEqual(['photo-1']);

  // The failed photo can be added again and the lot saved with both.
  await again.getByLabel('Add photos').setInputFiles(pngFile('back.png'));
  await expect(
    again.getByRole('img', { name: /^Preview of photo/ }),
  ).toHaveCount(2);
  await again.getByRole('button', { name: 'Save lot' }).click();
  await expect(page.getByText('Lot saved.', { exact: true })).toBeVisible();
  expect(
    requests.find(
      (entry) => entry.method === 'POST' && entry.path === '/catalogue/lots',
    )?.body,
  ).toMatchObject({
    title: 'Kept watch',
    reservePrice: 180,
    photoIds: ['photo-1', 'photo-2'],
    mainPhotoId: 'photo-1',
  });
});

test('a main photo chosen while another upload runs survives a session that ends during that upload', async ({
  page,
}) => {
  const uploaded: LotPhoto[] = [];
  const { session, handler } = endingSession(uploaded);
  const requests = await mockApi(page, handler);
  await mockPhotoUploads(page, { uploaded });
  // The third upload waits until released, then finds the session ended.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/catalogue/photos', async (route) => {
    const body = route.request().postData() ?? '';
    if (!body.includes('filename="detail.png"')) return route.fallback();
    await held;
    session.signedIn = false;
    await route.fulfill({
      status: 401,
      headers: corsHeaders,
      json: { code: 'SESSION_ENDED' },
    });
  });
  await page.goto('/catalogue');
  const form = page.getByRole('form', { name: 'Create lot', exact: true });
  await fillLot(form, { title: 'Kept watch' });
  await form
    .getByLabel('Add photos')
    .setInputFiles([pngFile('front.png'), pngFile('back.png')]);
  await expect(
    form.getByRole('img', { name: /^Preview of photo/ }),
  ).toHaveCount(2);
  await form.getByLabel('Add photos').setInputFiles(pngFile('detail.png'));
  await form.getByRole('radio', { name: 'Main photo (photo 2)' }).check();
  release();

  await expect(page).toHaveURL(/\/login\?returnTo=%2Fcatalogue$/);
  await logInAgain(page);
  const again = page.getByRole('form', { name: 'Create lot', exact: true });
  await expect(
    again.getByText('Your entries were kept', { exact: true }),
  ).toBeVisible();
  expect(await photoOrder(page)).toEqual(['photo-1', 'photo-2']);
  await expect(
    again.getByRole('radio', { name: 'Main photo (photo 2)' }),
  ).toBeChecked();
  await again.getByRole('button', { name: 'Save lot' }).click();
  await expect(page.getByText('Lot saved.', { exact: true })).toBeVisible();
  expect(
    requests.find(
      (entry) => entry.method === 'POST' && entry.path === '/catalogue/lots',
    )?.body,
  ).toMatchObject({ photoIds: ['photo-1', 'photo-2'], mainPhotoId: 'photo-2' });
});

for (const screen of [
  { name: 'desktop', width: 1280, height: 720 },
  { name: 'phone', width: 375, height: 667 },
]) {
  test(`Edit scrolls to the editor and focuses it on a ${screen.name} screen, and opening the same lot again keeps unsaved changes`, async ({
    page,
  }) => {
    await page.setViewportSize(screen);
    const lots = [1, 2, 3, 4].map((number) => ({
      ...draftLot,
      id: `lot-${number}`,
      lotNumber: number,
      title: `Watch ${number}`,
    }));
    await mockApi(page, catalogueApi([], lots));
    await page.goto('/catalogue');
    const heading = page.getByRole('heading', { name: 'Edit lot' });
    const edit = page.getByRole('form', { name: 'Edit lot', exact: true });
    const title = edit.getByLabel('Title', { exact: true });
    const lastLot = page.getByRole('button', { name: 'Edit lot Watch 4' });

    await page.getByRole('tab', { name: /^Lots/ }).click();
    await lastLot.click();
    await expect(heading).toBeInViewport();
    await expect(edit.getByLabel('Auction', { exact: true })).toBeFocused();
    await expect(title).toHaveValue('Watch 4');

    await title.fill('Unsaved title');
    await page.getByRole('tab', { name: /^Lots/ }).click();
    await lastLot.click();
    await expect(heading).toBeInViewport();
    await expect(edit.getByLabel('Auction', { exact: true })).toBeFocused();
    await expect(title).toHaveValue('Unsaved title');

    await page.getByRole('tab', { name: /^Lots/ }).click();
    await page.getByRole('button', { name: 'Edit lot Watch 2' }).click();
    await expect(heading).toBeInViewport();
    await expect(title).toHaveValue('Watch 2');
  });
}
