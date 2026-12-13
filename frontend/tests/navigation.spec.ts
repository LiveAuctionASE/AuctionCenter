import { expect, test } from '@playwright/test';

test('users can navigate, refresh, and use browser history', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Welcome to LiveBid' }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Home', exact: true }),
  ).toHaveAttribute('aria-current', 'page');

  await page.getByRole('link', { name: 'Auctions', exact: true }).click();
  await expect(page).toHaveURL(/\/auctions$/);
  await expect(
    page.getByRole('heading', { name: 'Auctions', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Auctions', exact: true }),
  ).toHaveAttribute('aria-current', 'page');

  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Auctions', exact: true }),
  ).toBeVisible();

  await page.getByRole('link', { name: 'Login', exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();

  await page.goBack();
  await expect(
    page.getByRole('heading', { name: 'Auctions', exact: true }),
  ).toBeVisible();
  await page.goForward();
  await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Login' })).toBeVisible();

  expect(errors).toEqual([]);
});

test('unknown routes show a fallback with a working home link', async ({
  page,
}) => {
  await page.goto('/unknown-page');
  await expect(
    page.getByRole('heading', { name: 'Page not found' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Return home' }).click();
  await expect(page).toHaveURL('/');
  await expect(
    page.getByRole('heading', { name: 'Welcome to LiveBid' }),
  ).toBeVisible();
});
