import { corsHeaders, expect, test, type Page } from './fixtures';
import { sampleLots } from '../src/services/sampleData';

// Sample data times are UTC; check them as shown in Vienna.
test.use({ timezoneId: 'Europe/Vienna' });

// The sample auctions run in January 2027. Each test starts before they
// open, so the statuses do not depend on the real date. A test can set
// another time to check the other statuses.
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-10T12:00:00Z'));
});

// The value shown next to a label in a details list.
const fact = (page: Page, label: string) =>
  page.locator(`dt:text-is("${label}") + dd`).first();
const mainPhoto = (page: Page) => page.locator('.lot-gallery > img');
const thumbnail = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true });

test('an auction page shows its status, times with the time zone, terms and lots', async ({
  page,
}) => {
  await page.goto('/auctions/a1');
  await expect(
    page.getByText(
      'Restored scooters, motorcycles, and parts from private collections.',
    ),
  ).toBeVisible();
  await expect(fact(page, 'Status')).toHaveText('Upcoming');
  await expect(fact(page, 'Starts')).toHaveText('15 Jan 2027, 18:00 CET');
  await expect(fact(page, 'Ends')).toHaveText('15 Jan 2027, 21:00 CET');
  await expect(page.getByText('Auction terms for testing.')).toBeVisible();

  await expect(
    page.getByRole('link', { name: 'Gold pocket watch' }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('link', { name: 'Italian scooter, 1966' }),
  ).toHaveAttribute('href', '/auctions/a1/lots/l1');
  await expect(
    page.getByRole('link', { name: 'Chrome headlamp set' }),
  ).toHaveAttribute('href', '/auctions/a1/lots/l4');
});

test('the auction list shows the status and times of each auction', async ({
  page,
}) => {
  await page.goto('/auctions');
  const card = page
    .getByRole('article')
    .filter({ hasText: 'Watches and jewellery' });
  await expect(card).toContainText('Upcoming');
  await expect(card).toContainText('22 Jan 2027, 18:00 CET');
  await expect(card).toContainText('22 Jan 2027, 20:00 CET');
});

test('a lot page shows its public details and links to its auction', async ({
  page,
}) => {
  await page.goto('/auctions/a1/lots/l1');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Italian scooter, 1966' }),
  ).toBeVisible();
  await expect(page.getByText('Lot 1', { exact: true })).toBeVisible();
  await expect(
    page.getByText('Restored two-stroke scooter in original light blue paint.'),
  ).toBeVisible();
  await expect(fact(page, 'Status')).toHaveText('Upcoming');
  await expect(fact(page, 'Starting price')).toHaveText('€2,500.00');
  await expect(fact(page, 'Estimate')).toHaveText('€3,000.00 – €4,500.00');
  await expect(fact(page, 'Closes')).toHaveText('15 Jan 2027, 20:00 CET');
  await expect(
    page.getByRole('heading', { level: 2, name: 'Condition report' }),
  ).toBeVisible();
  await expect(page.getByText(/The engine starts and runs/)).toBeVisible();
  // The bid button stays where it was, disabled for visitors.
  await expect(page.getByRole('button', { name: 'Place bid' })).toBeDisabled();

  await fact(page, 'Auction')
    .getByRole('link', { name: 'Classic vehicles' })
    .click();
  await expect(page).toHaveURL(/\/auctions\/a1$/);
  await page.goBack();
  await page.getByRole('link', { name: 'Back to Classic vehicles' }).click();
  await expect(page).toHaveURL(/\/auctions\/a1$/);
});

test('the status follows the auction times and the lot closing time', async ({
  page,
}) => {
  // The auction runs from 18:00 to 21:00; the scooter closes at 20:00 and
  // the motorcycle at 20:10 (Vienna time). These times replace the one set
  // before each test.
  await page.clock.setFixedTime(new Date('2027-01-15T18:30:00Z'));
  await page.goto('/auctions/a1');
  await expect(fact(page, 'Status')).toHaveText('Open for bidding');
  await page.goto('/auctions/a1/lots/l1');
  await expect(fact(page, 'Status')).toHaveText('Open for bidding');

  await page.clock.setFixedTime(new Date('2027-01-15T19:05:00Z'));
  await page.goto('/auctions/a1/lots/l1');
  await expect(fact(page, 'Status')).toHaveText('Closed');
  await page.goto('/auctions/a1/lots/l2');
  await expect(fact(page, 'Status')).toHaveText('Open for bidding');

  await page.clock.setFixedTime(new Date('2027-01-15T20:30:00Z'));
  await page.goto('/auctions/a1');
  await expect(fact(page, 'Status')).toHaveText('Ended');
  await page.goto('/auctions/a1/lots/l2');
  await expect(fact(page, 'Status')).toHaveText('Closed');
});

test('the gallery starts on the main photo and the thumbnails choose another, by mouse or keyboard', async ({
  page,
}) => {
  await page.goto('/auctions/a1/lots/l1');
  // The second photo is the chosen main photo.
  await expect(mainPhoto(page)).toHaveAttribute(
    'src',
    '/images/samples/scooter-side.svg',
  );
  await expect(mainPhoto(page)).toHaveAccessibleName(
    'Italian scooter, 1966, photo 2 of 3',
  );
  const thumbnails = page
    .getByRole('list', { name: 'Lot photos' })
    .getByRole('button');
  await expect(thumbnails).toHaveCount(3);
  await expect(thumbnail(page, 'Show photo 2 of 3')).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await thumbnail(page, 'Show photo 1 of 3').click();
  await expect(mainPhoto(page)).toHaveAttribute(
    'src',
    '/images/samples/scooter-front.svg',
  );
  await expect(mainPhoto(page)).toHaveAccessibleName(
    'Italian scooter, 1966, photo 1 of 3',
  );
  await expect(thumbnail(page, 'Show photo 1 of 3')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(thumbnail(page, 'Show photo 2 of 3')).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  // Tab moves between the thumbnails; Enter and Space choose one.
  await thumbnail(page, 'Show photo 1 of 3').focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(thumbnail(page, 'Show photo 3 of 3')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(mainPhoto(page)).toHaveAttribute(
    'src',
    '/images/samples/scooter-detail.svg',
  );
  await page.keyboard.press('Shift+Tab');
  await expect(thumbnail(page, 'Show photo 2 of 3')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(mainPhoto(page)).toHaveAttribute(
    'src',
    '/images/samples/scooter-side.svg',
  );
});

test('a lot without photos shows the placeholder and no thumbnails', async ({
  page,
}) => {
  await page.goto('/auctions/a1/lots/l2');
  await expect(mainPhoto(page)).toHaveAttribute(
    'src',
    '/images/lot-placeholder.svg',
  );
  await expect(page.getByRole('list', { name: 'Lot photos' })).toHaveCount(0);
});

test('an unknown lot shows a not found message with a link back to the auction', async ({
  page,
}) => {
  await page.goto('/auctions/a1/lots/unknown');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Lot not found' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Back to auction' }).click();
  await expect(page).toHaveURL(/\/auctions\/a1$/);
});

test('search results open the lot page in the right auction', async ({
  page,
}) => {
  await page.route(
    (url) => url.pathname === '/api/lots',
    (route) =>
      route.request().method() === 'OPTIONS'
        ? route.fulfill({ status: 204, headers: corsHeaders })
        : route.fulfill({
            headers: corsHeaders,
            json: sampleLots.filter((lot) => lot.id === 'l6'),
          }),
  );
  await page.goto('/lots?search=pocket');
  await page.getByRole('link', { name: 'Gold pocket watch' }).click();
  await expect(page).toHaveURL(/\/auctions\/a2\/lots\/l6$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Gold pocket watch' }),
  ).toBeVisible();
  await expect(fact(page, 'Auction')).toHaveText('Watches and jewellery');
});

test.describe('on a 375px wide screen', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('the gallery thumbnails can be tapped', async ({ page }) => {
    await page.goto('/auctions/a2/lots/l6');
    await expect(mainPhoto(page)).toHaveAttribute(
      'src',
      '/images/samples/pocket-watch-front.svg',
    );
    await thumbnail(page, 'Show photo 2 of 2').click();
    await expect(mainPhoto(page)).toHaveAttribute(
      'src',
      '/images/samples/pocket-watch-back.svg',
    );
  });
});
