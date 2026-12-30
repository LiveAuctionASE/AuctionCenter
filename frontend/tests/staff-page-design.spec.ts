import { test, expect, corsHeaders } from './fixtures';
import { makeUser, managedAuction, mockApi, sessionReply } from './apiMock';
import {
  catalogueApi,
  draftLot,
  mockPhotoUploads,
  pngFile,
  pngBase64,
} from './lotHelpers';

test.use({ timezoneId: 'Europe/Vienna' });

test('tabs support keyboard navigation, browser history and reload', async ({
  page,
}) => {
  await mockApi(page, catalogueApi([], [draftLot]));
  await page.goto('/catalogue');
  const form = page.getByRole('tab', { name: 'Create lot', exact: true });
  const lots = page.getByRole('tab', { name: /^Lots/ });
  await expect(form).toHaveAttribute('aria-selected', 'true');
  await form.focus();
  await page.keyboard.press('ArrowRight');
  await expect(lots).toBeFocused();
  await expect(lots).toHaveAttribute('aria-selected', 'true');
  await expect(
    page.getByRole('form', { name: 'Create lot', exact: true }),
  ).toBeHidden();
  await page.reload();
  await expect(lots).toHaveAttribute('aria-selected', 'true');
  await page.goBack();
  await expect(form).toHaveAttribute('aria-selected', 'true');
  await form.focus();
  await page.keyboard.press('End');
  await expect(lots).toBeFocused();
  await page.keyboard.press('Home');
  await expect(form).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(lots).toBeFocused();
});

test('Back to lots and the Lots tab keep new lot entries and photos without saving', async ({
  page,
}) => {
  const requests = await mockApi(page, catalogueApi([]));
  await mockPhotoUploads(page);
  await page.goto('/catalogue');
  const form = page.getByRole('form', { name: 'Create lot', exact: true });
  await form.getByLabel('Title', { exact: true }).fill('Unfinished watch');
  await form
    .getByLabel('Description')
    .fill('Still preparing this description.');
  await form.getByLabel('Add photos').setInputFiles(pngFile('watch.png'));
  await expect(
    form.getByRole('img', { name: 'Preview of photo 1' }),
  ).toBeVisible();
  const lots = page.getByRole('tab', { name: /^Lots/ });
  for (const action of [
    form.getByRole('button', { name: 'Back to lots' }),
    lots,
  ]) {
    await action.click();
    await expect(lots).toHaveAttribute('aria-selected', 'true');
    await expect(form).toBeHidden();
    await page.getByRole('tab', { name: 'Create lot', exact: true }).click();
    await expect(form.getByLabel('Title', { exact: true })).toHaveValue(
      'Unfinished watch',
    );
    await expect(form.getByLabel('Description')).toHaveValue(
      'Still preparing this description.',
    );
    await expect(
      form.getByRole('img', { name: 'Preview of photo 1' }),
    ).toBeVisible();
  }
  expect(
    requests.filter(
      ({ method, path }) => method === 'POST' && path === '/catalogue/lots',
    ),
  ).toHaveLength(0);
});

test('status filters retain draft and ready edit actions, and published cards only link to their public view', async ({
  page,
}) => {
  const lots = [
    draftLot,
    {
      ...draftLot,
      id: 'lot-2',
      title: 'Ready watch',
      status: 'ready' as const,
    },
    {
      ...draftLot,
      id: 'lot-3',
      title: 'Published watch',
      status: 'published' as const,
    },
    {
      ...draftLot,
      id: 'lot-4',
      title: 'Ready clock',
      status: 'ready' as const,
    },
  ];
  await mockApi(page, catalogueApi([], lots));
  await page.goto('/catalogue?tab=lots');
  await expect(page.getByRole('article')).toHaveCount(4);
  const summary = page.getByLabel('Lot summary');
  await expect(summary.getByRole('term')).toHaveText([
    'Total lots',
    'Drafts',
    'Ready for publication',
    'Published',
  ]);
  await expect(summary.locator('dd strong')).toHaveText(['4', '1', '2', '1']);
  const filter = page.getByLabel('Filter by status');
  await filter.selectOption('published');
  const card = page.getByRole('article');
  await expect(card).toHaveCount(1);
  await expect(card.getByText('Published · Read-only')).toBeVisible();
  await expect(card.getByRole('button')).toHaveCount(0);
  await expect(
    card.getByRole('link', { name: 'View Published watch' }),
  ).toHaveAttribute('href', '/auctions/a1/lots/lot-3');
  await filter.selectOption('draft');
  await expect(
    card.getByRole('button', { name: 'Edit lot Prepared watch' }),
  ).toBeVisible();
  await filter.selectOption('ready');
  await expect(
    card.getByText('Ready for publication', { exact: true }),
  ).toHaveCount(2);
  await card.getByRole('button', { name: 'Edit lot Ready watch' }).click();
  await expect(
    page.getByRole('tab', { name: 'Edit lot', exact: true }),
  ).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByLabel('Auction', { exact: true })).toBeFocused();
});

test('the upload area accepts dropped photos through the same validated upload flow', async ({
  page,
}) => {
  await mockApi(page, catalogueApi([]));
  const { received } = await mockPhotoUploads(page);
  await page.goto('/catalogue');
  const files = await page.evaluateHandle((base64) => {
    const data = new DataTransfer();
    data.items.add(
      new File(
        [Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))],
        'dropped.png',
        { type: 'image/png' },
      ),
    );
    data.items.add(new File(['notes'], 'notes.txt', { type: 'text/plain' }));
    return data;
  }, pngBase64);
  await page
    .locator('.upload-area')
    .dispatchEvent('drop', { dataTransfer: files });
  await expect(
    page.getByRole('img', { name: 'Preview of photo 1' }),
  ).toBeVisible();
  await expect(page.getByRole('alert')).toContainText(
    'notes.txt is not a JPEG, PNG or WebP',
  );
  expect(received).toEqual(['dropped.png']);
});

test('cancelling an edit returns to a clean create form without saving', async ({
  page,
}) => {
  const requests = await mockApi(page, catalogueApi([], [draftLot]));
  await page.goto('/catalogue');
  const create = page.getByRole('form', { name: 'Create lot', exact: true });
  for (const name of [
    'Lot details',
    'Valuation',
    'Photos',
    'Schedule and preparation',
  ]) {
    await expect(
      create.getByRole('group', { name, exact: true }),
    ).toBeVisible();
  }
  await page.getByRole('tab', { name: /^Lots/ }).click();
  await page
    .getByRole('button', { name: 'Edit lot Prepared watch', exact: true })
    .click();
  const edit = page.getByRole('form', { name: 'Edit lot', exact: true });
  await expect(
    page.getByText(/^Editing lot 1: Prepared watch\./),
  ).toBeVisible();
  await edit.getByLabel('Title', { exact: true }).fill('Unsaved change');
  await edit.getByRole('button', { name: 'Cancel editing' }).click();
  await expect(page).toHaveURL(/\/catalogue$/);
  await expect(create.getByLabel('Title', { exact: true })).toHaveValue('');
  await page.getByRole('tab', { name: /^Lots/ }).click();
  await expect(
    page.getByRole('heading', { name: '1. Prepared watch', exact: true }),
  ).toBeVisible();
  expect(requests.filter(({ method }) => method !== 'GET')).toHaveLength(0);
});

test('edit actions stay disabled during a save and repeated submissions are ignored', async ({
  page,
}) => {
  const requests = await mockApi(page, catalogueApi([], [draftLot]));
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  let writes = 0;
  await page.route('**/api/catalogue/lots/lot-1', async (route) => {
    if (route.request().method() !== 'PATCH') return route.fallback();
    writes += 1;
    await held;
    await route.fallback();
  });
  await page.goto('/catalogue?lot=lot-1');
  const edit = page.getByRole('form', { name: 'Edit lot', exact: true });
  const save = edit.getByRole('button', { name: 'Save lot' });
  await save.click();
  await expect(save).toHaveAttribute('aria-busy', 'true');
  await expect(save).toBeDisabled();
  await expect(
    edit.getByRole('button', { name: 'Cancel editing' }),
  ).toBeDisabled();
  await edit.dispatchEvent('submit');
  release();
  await expect(page.getByText('Lot saved.', { exact: true })).toBeVisible();
  expect(writes).toBe(1);
  expect(requests.filter(({ method }) => method === 'PATCH')).toHaveLength(1);
});

for (const width of [375, 1280]) {
  test(`lot navigation keeps unsaved entries and actions stay visible at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 720 });
    await mockApi(page, catalogueApi([], [draftLot]));
    await page.goto('/catalogue?lot=lot-1');
    const form = page.getByRole('form', { name: 'Edit lot', exact: true });
    await form.getByLabel('Title', { exact: true }).fill('Unsaved watch');
    const save = form.getByRole('button', { name: 'Save lot' });
    const cancel = form.getByRole('button', { name: 'Cancel editing' });
    await expect(save).toBeInViewport();
    await expect(cancel).toBeInViewport();
    await form.getByLabel('Condition report').focus();
    await expect(save).toBeInViewport();
    await expect(cancel).toBeInViewport();
    await page.getByRole('tab', { name: /^Lots/ }).click();
    await expect(form).toBeHidden();
    await expect(page.getByRole('tabpanel', { name: /^Lots/ })).toBeVisible();
    await expect(page).toHaveURL(/\?lot=lot-1&tab=lots$/);
    await page.getByRole('tab', { name: 'Edit lot', exact: true }).click();
    await expect(form).toBeVisible();
    await expect(form.getByLabel('Title', { exact: true })).toHaveValue(
      'Unsaved watch',
    );
  });

  test(`lot cards use ${width > 1000 ? 'three columns' : 'one column'} at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 720 });
    const lots = [1, 2, 3].map((number) => ({
      ...draftLot,
      id: `lot-${number}`,
      lotNumber: number,
      title: `Watch ${number}`,
    }));
    await mockApi(page, catalogueApi([], lots));
    await page.goto('/catalogue?tab=lots');
    const cards = page.getByRole('article');
    await expect(cards).toHaveCount(3);
    const first = (await cards.nth(0).boundingBox())!;
    const second = (await cards.nth(1).boundingBox())!;
    const third = (await cards.nth(2).boundingBox())!;
    if (width > 1000) {
      expect(second.y).toBe(first.y);
      expect(second.x).toBeGreaterThan(first.x + first.width);
      expect(third.y).toBe(first.y);
    } else {
      expect(second.x).toBe(first.x);
      expect(second.y).toBeGreaterThan(first.y + first.height);
    }
  });
}

for (const state of [
  {
    route: '/management',
    endpoint: 'management/auctions',
    heading: 'Manage auctions',
    empty: 'No auctions to manage.',
  },
  {
    route: '/catalogue',
    endpoint: 'catalogue/lots',
    heading: 'Prepare lots',
    empty: 'No lots yet.',
  },
]) {
  test(`${state.heading} shows loading, an error with retry, and an empty state`, async ({
    page,
  }) => {
    await mockApi(page, ({ path }) => {
      if (path === '/auth/session')
        return sessionReply(makeUser(['cataloguer', 'auction-manager']));
      if (path === '/catalogue/auctions') return { json: [managedAuction] };
      if (path === `/${state.endpoint}`) return { json: [] };
    });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let fail = true;
    await page.route(`**/api/${state.endpoint}`, async (route) => {
      if (route.request().method() !== 'GET' || !fail) return route.fallback();
      await held;
      await route.fulfill({ status: 503, headers: corsHeaders, json: {} });
    });
    await page.goto(state.route);
    await expect(
      page.getByRole('heading', { level: 1, name: state.heading }),
    ).toBeVisible();
    await expect(page.getByRole('status')).toContainText('Loading…');
    if (state.route === '/management') {
      await expect(
        page.getByRole('link', { name: 'Create auction' }),
      ).toHaveAttribute('href', '/management/auctions/new');
    }
    release();
    await expect(page.getByRole('alert')).toContainText(
      'Could not load this information',
    );
    fail = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    if (state.route === '/catalogue')
      await page.getByRole('tab', { name: /^Lots/ }).click();
    await expect(page.getByText(state.empty, { exact: true })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
  });
}

test('without draft auctions, the lot list remains available and published lots have no edit action', async ({
  page,
}) => {
  await mockApi(
    page,
    catalogueApi(
      [],
      [{ ...draftLot, status: 'published' }],
      [{ ...managedAuction, status: 'published' }],
    ),
  );
  await page.goto('/catalogue?lot=lot-1');
  await expect(
    page.getByText('No draft auctions are available for preparation.'),
  ).toBeVisible();
  await expect(
    page.getByRole('form', { name: 'Create lot', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('tab', { name: /^Lots/ }).click();
  const card = page.getByRole('article');
  await expect(card.getByText('Published', { exact: true })).toBeVisible();
  await expect(card.getByText('Published · Read-only')).toBeVisible();
  await expect(card.getByRole('button')).toHaveCount(0);
});

for (const width of [320, 375, 1280]) {
  test(`staff pages wrap long content and retain readable statuses at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const longTitle = `Collection ${'UnbrokenTitle'.repeat(20)}`;
    const longDescription = `Auction details ${'UnbrokenDescription'.repeat(30)}`;
    const user = {
      ...makeUser(['cataloguer', 'auction-manager', 'admin']),
      name: longTitle,
      email: `${'long'.repeat(20)}@example.com`,
    };
    // The backend sends the lifecycle, so the status does not depend on today.
    const auctions = (['draft', 'published', 'closed'] as const).map(
      (status, index) => ({
        ...managedAuction,
        id: `a${index + 1}`,
        title: `${longTitle} ${index + 1}`,
        description: longDescription,
        status,
        lifecycle: status,
      }),
    );
    const lots = ['draft', 'ready', 'published'].map((status, index) => ({
      ...draftLot,
      id: `lot-${index + 1}`,
      lotNumber: index + 1,
      title: `${longTitle} ${index + 1}`,
      description: longDescription,
      status,
    }));
    await mockApi(page, ({ path }) => {
      if (path === '/auth/session') return sessionReply(user);
      if (path === '/admin/accounts') return { json: [user] };
      if (path === '/management/auctions' || path === '/catalogue/auctions')
        return { json: auctions };
      if (path === '/catalogue/lots') return { json: lots };
    });
    for (const route of ['/catalogue', '/management', '/account', '/admin']) {
      await page.goto(route);
      if (route === '/catalogue')
        await page.getByRole('tab', { name: /^Lots/ }).click();
      if (route === '/catalogue' || route === '/management') {
        await expect(page.getByRole('article')).toHaveCount(3);
        for (const status of route === '/catalogue'
          ? ['Draft', 'Ready for publication', 'Published']
          : ['Draft', 'Published', 'Closed']) {
          await expect(
            page.getByRole('article').getByText(status, { exact: true }),
          ).toBeVisible();
        }
        if (route === '/catalogue') {
          await page
            .getByRole('button', {
              name: `Edit lot ${longTitle} 1`,
              exact: true,
            })
            .click();
          await expect(
            page.getByRole('form', { name: 'Edit lot', exact: true }),
          ).toBeVisible();
        } else {
          await expect(
            page.getByRole('link', {
              name: `Manage ${longTitle} 1`,
              exact: true,
            }),
          ).toHaveAttribute('href', '/management/auctions/a1');
          const schedule = page.getByRole('article').first();
          await expect(schedule).toContainText('15 Jan 2027, 11:00');
          await expect(schedule).toContainText('15 Jan 2027, 21:00');
        }
      } else {
        await expect(
          page.getByRole('button', {
            name: route === '/account' ? 'Save account' : 'Save access',
            exact: true,
          }),
        ).toBeVisible();
      }
      expect(
        await page.evaluate(
          'document.documentElement.scrollWidth - window.innerWidth',
        ),
        route,
      ).toBeLessThanOrEqual(0);
    }
  });
}
