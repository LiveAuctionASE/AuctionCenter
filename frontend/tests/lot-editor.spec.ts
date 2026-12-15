import { test, expect, type Page } from './fixtures';
import { mockApi } from './apiMock';
import {
  catalogueApi,
  draftLot,
  fillLot,
  mockPhotoUploads,
  pngFile,
} from './lotHelpers';
import type { LotPhoto } from '../src/types/access';

// A fixed time zone makes local closing times and their UTC values predictable.
test.use({ timezoneId: 'Europe/Vienna' });

const photoOrder = (page: Page) =>
  page
    .locator('[data-photo-id]')
    .evaluateAll((items) =>
      items.map((item) => (item as HTMLElement).dataset.photoId),
    );

test('cataloguers create a lot with estimates, a hidden reserve and ordered photos', async ({
  page,
}) => {
  const uploaded: LotPhoto[] = [];
  const requests = await mockApi(page, catalogueApi(uploaded));
  await mockPhotoUploads(page, { uploaded });
  await page.goto('/catalogue');
  const form = page.getByRole('form', { name: 'Create lot', exact: true });
  await fillLot(form, { reservePrice: '180' });
  await expect(
    form.getByText(
      'Hidden from bidders. The lot is not sold below this price.',
    ),
  ).toBeVisible();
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
  await page.getByRole('button', { name: 'Edit Prepared watch' }).click();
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
      'Choose a closing time between 15 Jan 2027, 11:00 and 15 Jan 2027, 21:00.',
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
  await page.goto('/catalogue');
  await expect(
    page.getByRole('heading', { name: '2. Sold clock', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Edit Sold clock' }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Edit Prepared watch' }).click();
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
