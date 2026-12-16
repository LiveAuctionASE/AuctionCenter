import { expect, type BrowserContext, type Page } from '@playwright/test';

export async function openSignedInTab(
  page: Page,
  context: BrowserContext,
  name: string,
) {
  // newPage + goto has no opener and does not inherit the original sessionStorage.
  const other = await context.newPage();
  await other.goto(new URL('/account', page.url()).href);
  await expect(
    other.getByText(`Signed in as ${name}`, { exact: true }),
  ).toBeVisible();
  await other.reload();
  await expect(
    other.getByRole('heading', { name: 'My account', exact: true }),
  ).toBeVisible();
  const saved = await other.evaluate(() => JSON.stringify(localStorage));
  const token = await other.evaluate(
    () =>
      Object.entries(sessionStorage).find(([key]) =>
        key.startsWith('livebid.accessToken:'),
      )?.[1],
  );
  if (token) expect(saved.includes(token)).toBe(false);
  expect(saved).not.toContain('livebid.demo.session');
  return other;
}

export async function expectSignedOut(...pages: Page[]) {
  for (const page of pages) {
    await expect(
      page.getByRole('link', { name: 'Login', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'My account', exact: true }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() =>
        Object.keys(sessionStorage).some((key) =>
          key.startsWith('livebid.accessToken:'),
        ),
      ),
    ).toBe(false);
  }
}
