import { expect, test } from './fixtures';

// Sample data times are UTC; check them as shown in Vienna.
test.use({ timezoneId: 'Europe/Vienna' });

test('selecting an auction shows its lots and their information', async ({
  page,
}) => {
  await page.goto('/auctions');
  await page.getByRole('link', { name: 'Classic vehicles' }).click();

  await expect(page).toHaveURL(/\/auctions\/a1$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Classic vehicles' }),
  ).toBeVisible();
  await expect(page.getByText('15 Jan 2027, 18:00')).toBeVisible();

  const lots = page.getByRole('article');
  await expect(lots.getByRole('heading', { level: 3 })).toHaveText([
    'Italian scooter, 1966',
    'Touring motorcycle, 1972',
    'Leather riding jacket',
    'Chrome headlamp set',
  ]);
  const firstLot = lots.first();
  await expect(firstLot.locator('img')).toBeVisible();
  await expect(firstLot).toContainText('€2,500.00');
  await expect(firstLot).toContainText('15 Jan 2027, 20:00');
});

test('each auction shows only its own lots', async ({ page }) => {
  await page.goto('/auctions');
  await page.getByRole('link', { name: 'Watches and jewellery' }).click();
  await expect(
    page.getByRole('article').getByRole('heading', { level: 3 }),
  ).toHaveText([
    'Steel diving watch, 1971',
    'Gold pocket watch',
    'Silver bracelet',
  ]);
  await expect(page.getByText('Italian scooter, 1966')).toHaveCount(0);
});

test('an auction without lots shows an empty state', async ({ page }) => {
  await page.goto('/auctions/a3');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Design furniture' }),
  ).toBeVisible();
  await expect(page.getByText('No lots yet')).toBeVisible();
});

test('selecting a lot opens its details', async ({ page }) => {
  await page.goto('/auctions/a1');
  await page.getByRole('link', { name: 'Touring motorcycle, 1972' }).click();

  await expect(page).toHaveURL(/\/auctions\/a1\/lots\/l2$/);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Touring motorcycle, 1972' }),
  ).toBeVisible();
  await expect(page.getByText('Lot 2', { exact: true })).toBeVisible();
  await expect(page.getByText('€4,800.00')).toBeVisible();
  await expect(page.getByText('15 Jan 2027, 20:10')).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Auctions', exact: true }),
  ).toHaveAttribute('aria-current', 'page');

  await page.getByRole('link', { name: 'Back to Classic vehicles' }).click();
  await expect(page).toHaveURL(/\/auctions\/a1$/);
});

test('unknown auctions and lots show a not found message', async ({ page }) => {
  await page.goto('/auctions/unknown');
  await expect(
    page.getByRole('heading', { name: 'Auction not found' }),
  ).toBeVisible();

  // l1 belongs to auction a1, not a2.
  await page.goto('/auctions/a2/lots/l1');
  await expect(
    page.getByRole('heading', { name: 'Lot not found' }),
  ).toBeVisible();
});

test('the lot image placeholder is served', async ({ page }) => {
  const response = await page.request.get('/images/lot-placeholder.svg');
  expect(response.ok()).toBe(true);
});

test.describe('on a 375px wide screen', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('auction and lot pages fit the screen', async ({ page }) => {
    for (const path of [
      '/auctions',
      '/auctions/a1',
      '/auctions/a1/lots/l1',
      '/auctions/a2/lots/l6',
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const overflow = Number(
        await page.evaluate(
          'document.documentElement.scrollWidth - window.innerWidth',
        ),
      );
      expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
    }
  });
});
