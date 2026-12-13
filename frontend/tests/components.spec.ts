import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/style-guide');
});

test('buttons show disabled and loading states', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Primary' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Disabled' })).toBeDisabled();
  const loading = page.getByRole('button', { name: 'Saving…' });
  await expect(loading).toBeDisabled();
  await expect(loading).toHaveAttribute('aria-busy', 'true');
});

test('form fields link hints and errors, and block double submission', async ({
  page,
}) => {
  const form = page.getByRole('form', { name: 'Example form' });
  const title = form.getByRole('textbox', { name: 'Title' });
  await expect(title).toHaveAccessibleDescription('Shown in the auction list.');

  await form.getByRole('button', { name: 'Submit' }).click();
  await expect(title).toHaveAttribute('aria-invalid', 'true');
  await expect(title).toHaveAccessibleDescription(
    'Shown in the auction list. Enter a title.',
  );
  await expect(title).toBeFocused();

  await title.fill('Vintage scooter');
  await expect(title).not.toHaveAttribute('aria-invalid');
  await form
    .getByRole('spinbutton', { name: 'Starting price (€)' })
    .fill('100');
  await form.getByRole('button', { name: 'Submit' }).dblclick();
  const pending = form.getByRole('button', { name: 'Submitting…' });
  await expect(pending).toBeDisabled();
  await expect(pending).toHaveAttribute('aria-busy', 'true');
  await expect(form.getByRole('status')).toContainText(
    'Submissions received: 1',
  );
});

test('loading, error, success, and empty states are distinguishable', async ({
  page,
}) => {
  await expect(
    page.getByRole('status').filter({ hasText: 'Loading auctions…' }),
  ).toBeVisible();
  const error = page.getByRole('alert');
  await expect(error).toContainText('Could not load auctions');
  await error.getByRole('button', { name: 'Try again' }).click();
  await expect(
    error.getByRole('button', { name: 'Try again' }),
  ).toHaveAttribute('aria-busy', 'true');
  await expect(
    page.getByRole('status').filter({ hasText: 'Changes saved' }),
  ).toBeVisible();
  await expect(page.getByText('No auctions yet')).toBeVisible();
});

test('navigation links match the sign-in state and roles', async ({ page }) => {
  const preview = (label: string) =>
    page.getByRole('navigation', { name: `Navigation preview: ${label}` });

  await expect(
    preview('Guest').getByRole('link', { name: 'Login' }),
  ).toBeVisible();
  const bidder = preview('Bidder');
  await expect(bidder.getByText('Signed in as Alex')).toBeVisible();
  await expect(bidder.getByRole('link', { name: 'My account' })).toBeVisible();
  await expect(bidder.getByRole('button', { name: 'Log out' })).toBeVisible();
  await expect(bidder.getByRole('link', { name: 'Login' })).toHaveCount(0);
  await expect(bidder.getByRole('link', { name: 'Sell an item' })).toHaveCount(
    0,
  );
  await expect(
    preview('Seller').getByRole('link', { name: 'Sell an item' }),
  ).toBeVisible();
  await expect(
    preview('Admin').getByRole('link', { name: 'Admin' }),
  ).toBeVisible();
});

test.describe('on a 375px wide screen', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('wide tables scroll inside their container', async ({ page }) => {
    const table = page.getByRole('region', { name: 'Auctions ending today' });
    await expect(table).toBeVisible();
    const overflowInside = Number(
      await page.evaluate(
        "(() => { const el = document.querySelector('.table-container'); return el.scrollWidth - el.clientWidth; })()",
      ),
    );
    expect(overflowInside).toBeGreaterThan(0);
    await table.focus();
    await expect(table).toBeFocused();
  });
});
