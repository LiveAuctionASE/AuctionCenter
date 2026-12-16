import { test, expect, corsHeaders, type Page } from './fixtures';
import { sampleLots } from '../src/services/sampleData';
import { findLots } from '../src/demo/catalogSearch';
import { readFilters } from '../src/utils/catalogSearch';

// Sample data times are UTC; check them as shown in Vienna.
test.use({ timezoneId: 'Europe/Vienna' });

type Query = Record<string, string>;
// React's development mode loads twice; repeated identical requests count once.
const distinct = (queries: Query[]) =>
  queries.filter(
    (query, index) =>
      JSON.stringify(query) !== JSON.stringify(queries[index - 1]),
  );
type Reply = { status: number; json: unknown };
// Answers GET /lots like the backend does with the sample lots, and records
// every query. reply can answer a request differently, such as with an error.
async function mockLotSearch(
  page: Page,
  reply: (query: Query) => Reply | undefined = () => undefined,
) {
  const queries: Query[] = [];
  await page.route(
    (url) => url.pathname === '/api/lots',
    async (route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS')
        return route.fulfill({ status: 204, headers: corsHeaders });
      const query = Object.fromEntries(new URL(request.url()).searchParams);
      queries.push(query);
      const answer = reply(query) ?? {
        status: 200,
        json: findLots(
          sampleLots,
          readFilters((name) => query[name]),
        ),
      };
      await route.fulfill({ ...answer, headers: corsHeaders });
    },
  );
  return queries;
}
const searchForm = (page: Page) =>
  page.getByRole('search', { name: 'Lot search' });
const resultTitles = (page: Page) =>
  page.getByRole('article').getByRole('heading', { level: 3 });
const allLots = [
  'Italian scooter, 1966',
  'Touring motorcycle, 1972',
  'Leather riding jacket',
  'Chrome headlamp set',
  'Steel diving watch, 1971',
  'Gold pocket watch',
  'Silver bracelet',
];
async function expectFields(page: Page, values: string[]) {
  const form = searchForm(page);
  const fields = [
    form.getByLabel('Search', { exact: true }),
    form.getByLabel('Auction'),
    form.getByLabel('Lowest starting price (€)'),
    form.getByLabel('Highest starting price (€)'),
    form.getByLabel('Sort by'),
  ];
  for (const [index, field] of fields.entries())
    await expect(field).toHaveValue(values[index]);
}

test('visitors combine search, auction, price range and sorting, and the address keeps them', async ({
  page,
}) => {
  const queries = await mockLotSearch(page);
  await page.goto('/lots');
  await expect(resultTitles(page)).toHaveText(allLots);
  expect(distinct(queries)).toEqual([{ sort: 'closing' }]);

  const form = searchForm(page);
  await form.getByLabel('Search', { exact: true }).fill('  watch ');
  await form
    .getByLabel('Auction')
    .selectOption({ label: 'Watches and jewellery' });
  await form.getByLabel('Lowest starting price (€)').fill('100');
  // A decimal comma is accepted.
  await form.getByLabel('Highest starting price (€)').fill('1500,00');
  await form
    .getByLabel('Sort by')
    .selectOption({ label: 'Starting price, highest first' });
  await form.getByRole('button', { name: 'Search', exact: true }).click();

  await expect(page).toHaveURL(
    /\/lots\?search=watch&auctionId=a2&minPrice=100&maxPrice=1500\.00&sort=price-desc$/,
  );
  const watches = ['Steel diving watch, 1971', 'Gold pocket watch'];
  await expect(resultTitles(page)).toHaveText(watches);
  await expect(page.getByText('2 lots found.', { exact: true })).toBeVisible();
  await expect(page.getByRole('article').first()).toContainText(
    'Watches and jewellery',
  );
  expect(queries.at(-1)).toEqual({
    sort: 'price-desc',
    search: 'watch',
    auctionId: 'a2',
    minPrice: '100',
    maxPrice: '1500.00',
  });
  const chosen = ['watch', 'a2', '100', '1500.00', 'price-desc'];

  // Reloading (or opening a shared link) restores the same search.
  await page.reload();
  await expectFields(page, chosen);
  await expect(resultTitles(page)).toHaveText(watches);

  await page.goBack();
  await expect(page).toHaveURL(/\/lots$/);
  await expectFields(page, ['', '', '', '', 'closing']);
  await expect(resultTitles(page)).toHaveText(allLots);
  await page.goForward();
  await expectFields(page, chosen);
  await expect(resultTitles(page)).toHaveText(watches);

  await page.getByRole('link', { name: 'Gold pocket watch' }).click();
  await expect(page).toHaveURL(/\/auctions\/a2\/lots\/l6$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Gold pocket watch' }),
  ).toBeVisible();
});

test('invalid price ranges show a clear message and are not searched', async ({
  page,
}) => {
  const queries = await mockLotSearch(page);
  await page.goto('/lots');
  await expect(resultTitles(page)).toHaveCount(7);
  const sent = queries.length;
  const form = searchForm(page);
  const lowest = form.getByLabel('Lowest starting price (€)');
  const highest = form.getByLabel('Highest starting price (€)');
  const search = form.getByRole('button', { name: 'Search', exact: true });

  await lowest.fill('cheap');
  await highest.fill('-5');
  await search.click();
  await expect(
    form.getByText(
      'Enter a price of 0 or more with at most two decimal places, for example 250 or 99.50.',
    ),
  ).toHaveCount(2);
  await expect(lowest).toBeFocused();

  await lowest.fill('500');
  await highest.fill('100');
  await search.click();
  const rangeError = form.getByText(
    'The lowest price cannot be higher than the highest price.',
  );
  await expect(rangeError).toBeVisible();
  await expect(lowest).toBeFocused();
  await expect(lowest).toHaveAttribute('aria-invalid', 'true');
  await expect(page).toHaveURL(/\/lots$/);
  expect(queries).toHaveLength(sent);

  // An address with an invalid range shows the same message and loads nothing.
  await page.goto('/lots?minPrice=500&maxPrice=100');
  await expect(rangeError).toBeVisible();
  await expect(page.getByText('Check the price range')).toBeVisible();
  expect(queries).toHaveLength(sent);

  await highest.fill('1000');
  await search.click();
  await expect(page).toHaveURL(/\/lots\?minPrice=500&maxPrice=1000$/);
  await expect(rangeError).toHaveCount(0);
  await expect(resultTitles(page)).toHaveText(['Gold pocket watch']);
});

test('clear all returns to the default catalogue view', async ({ page }) => {
  const queries = await mockLotSearch(page);
  await page.goto('/lots?search=watch&auctionId=a2&minPrice=100&sort=title');
  await expect(resultTitles(page)).toHaveText([
    'Gold pocket watch',
    'Steel diving watch, 1971',
  ]);
  expect(distinct(queries)).toEqual([
    { sort: 'title', search: 'watch', auctionId: 'a2', minPrice: '100' },
  ]);
  await searchForm(page).getByRole('button', { name: 'Clear all' }).click();
  await expect(page).toHaveURL(/\/lots$/);
  await expectFields(page, ['', '', '', '', 'closing']);
  await expect(resultTitles(page)).toHaveText(allLots);
  expect(queries.at(-1)).toEqual({ sort: 'closing' });
});

test('clear all also resets typed values and errors when no filters are applied', async ({
  page,
}) => {
  const queries = await mockLotSearch(page);
  await page.goto('/lots');
  await expect(resultTitles(page)).toHaveText(allLots);
  const sent = queries.length;
  const steps = await page.evaluate(() => history.length);
  const form = searchForm(page);
  const lowest = form.getByLabel('Lowest starting price (€)');
  await form.getByLabel('Search', { exact: true }).fill('watch');
  await form.getByLabel('Auction').selectOption('a2');
  await form.getByLabel('Sort by').selectOption('title');
  await lowest.fill('cheap');
  await form.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(lowest).toHaveAttribute('aria-invalid', 'true');

  await form.getByRole('button', { name: 'Clear all' }).click();
  await expectFields(page, ['', '', '', '', 'closing']);
  await expect(lowest).not.toHaveAttribute('aria-invalid');
  await expect(form.getByText(/^Enter a price/)).toHaveCount(0);
  await expect(page).toHaveURL(/\/lots$/);
  // Nothing was applied, so nothing loads again and Back is not doubled.
  expect(queries).toHaveLength(sent);
  expect(await page.evaluate(() => history.length)).toBe(steps);
});

test('an empty catalogue says so instead of offering to show all lots', async ({
  page,
}) => {
  await mockLotSearch(page, () => ({ status: 200, json: [] }));
  await page.goto('/lots');
  await expect(page.getByText('No public lots yet')).toBeVisible();
  await expect(page.getByText('No lots found.', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show all lots' })).toHaveCount(
    0,
  );
  // Sorting alone hides no lots.
  await page.goto('/lots?sort=title');
  await expect(page.getByText('No public lots yet')).toBeVisible();
});

test('empty results and failed requests are shown clearly, and failures can be retried', async ({
  page,
}) => {
  let failing = true;
  const queries = await mockLotSearch(page, () =>
    failing ? { status: 503, json: {} } : undefined,
  );
  await page.goto('/lots');
  await expect(page.getByRole('alert')).toContainText('Could not load lots');
  failing = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(resultTitles(page)).toHaveText(allLots);
  await expect(page.getByRole('alert')).toHaveCount(0);

  const form = searchForm(page);
  await form.getByLabel('Search', { exact: true }).fill('spaceship');
  await form.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(page.getByText('No lots match your search')).toBeVisible();
  await expect(page.getByText('No lots found.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Show all lots' }).click();
  await expect(page).toHaveURL(/\/lots$/);
  await expect(form.getByLabel('Search', { exact: true })).toHaveValue('');
  await expect(resultTitles(page)).toHaveText(allLots);
  expect(distinct(queries).map((query) => query.search ?? '')).toEqual([
    '',
    'spaceship',
    '',
  ]);
});

test('the search works with a keyboard and fits a phone screen', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 740 });
  await mockLotSearch(page);
  await page.goto('/lots');
  await expect(resultTitles(page)).toHaveCount(7);
  const overflow = Number(
    await page.evaluate(
      'document.documentElement.scrollWidth - window.innerWidth',
    ),
  );
  expect(overflow).toBeLessThanOrEqual(0);

  const form = searchForm(page);
  await form.getByLabel('Search', { exact: true }).focus();
  await page.keyboard.type('jacket');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/lots\?search=jacket$/);
  await expect(resultTitles(page)).toHaveText(['Leather riding jacket']);
  await expect(form.getByLabel('Search', { exact: true })).toBeFocused();
  for (const control of [
    form.getByLabel('Auction'),
    form.getByLabel('Lowest starting price (€)'),
    form.getByLabel('Highest starting price (€)'),
    form.getByLabel('Sort by'),
    form.getByRole('button', { name: 'Search', exact: true }),
    form.getByRole('button', { name: 'Clear all' }),
  ]) {
    await page.keyboard.press('Tab');
    await expect(control).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/lots$/);
  await expect(resultTitles(page)).toHaveCount(7);
});
