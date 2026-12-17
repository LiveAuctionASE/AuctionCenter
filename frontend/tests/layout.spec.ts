import { expect, test, type Page } from './fixtures';

const pages = [
  { path: '/', heading: 'Welcome to LiveBid' },
  { path: '/auctions', heading: 'Auctions' },
  { path: '/lots', heading: 'Search lots' },
  { path: '/login', heading: 'Login' },
  { path: '/register', heading: 'Register' },
  { path: '/forgot-password', heading: 'Forgot password' },
  { path: '/reset-password?token=test', heading: 'Reset password' },
  { path: '/unknown-page', heading: 'Page not found' },
];

function mainNavigation(page: Page) {
  return page.getByRole('navigation', {
    name: 'Main navigation',
    includeHidden: true,
  });
}

test('every page has the same header and navigation', async ({ page }) => {
  for (const { path, heading } of pages) {
    await page.goto(path);
    await expect(
      page.getByRole('heading', { level: 1, name: heading, exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('banner')).toBeVisible();
    await expect(mainNavigation(page)).toBeVisible();
  }
});

test('guests see the login link and no member links', async ({ page }) => {
  await page.goto('/');
  const navigation = mainNavigation(page);
  await expect(
    navigation.getByRole('link', { name: 'Login', exact: true }),
  ).toBeVisible();
  await expect(
    navigation.getByRole('link', { name: 'My account' }),
  ).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden();
});

test('keyboard users can skip to the main content', async ({ page }) => {
  await page.goto('/auctions');
  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('link', { name: 'Skip to content' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

test.describe('on a 375px wide screen', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('the menu button opens and closes the navigation', async ({ page }) => {
    await page.goto('/');
    const menuButton = page.getByRole('button', { name: 'Menu' });
    const navigation = mainNavigation(page);
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');
    await expect(navigation).toBeHidden();

    await menuButton.click();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'true');
    await navigation
      .getByRole('link', { name: 'Auctions', exact: true })
      .click();
    await expect(page).toHaveURL(/\/auctions$/);
    await expect(navigation).toBeHidden();

    await menuButton.click();
    await expect(
      navigation.getByRole('link', { name: 'Auctions', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await page.keyboard.press('Escape');
    await expect(navigation).toBeHidden();
    await expect(menuButton).toBeFocused();

    await menuButton.click();
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(navigation).toBeHidden();
  });

  test('the menu works with the keyboard', async ({ page }) => {
    await page.goto('/');
    const menuButton = page.getByRole('button', { name: 'Menu' });
    await menuButton.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await expect(
      mainNavigation(page).getByRole('link', { name: 'Home', exact: true }),
    ).toBeFocused();
  });

  test('page content fits the screen', async ({ page }) => {
    for (const { path } of [...pages, { path: '/style-guide' }]) {
      await page.goto(path);
      // A string expression runs in the browser; test files have no DOM types.
      const overflow = Number(
        await page.evaluate(
          'document.documentElement.scrollWidth - window.innerWidth',
        ),
      );
      expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(0);
    }
  });
});
