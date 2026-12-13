import { expect, test } from '@playwright/test';

const screens = [
  ['dashboard', 'Dashboard'],
  ['sign-in', 'Sign in'],
  ['users', 'Users'],
  ['vehicles', 'Vehicles'],
  ['drivers', 'Drivers'],
  ['documents', 'Documents'],
  ['dispatch', 'Dispatch'],
  ['rules', 'Rules'],
  ['dry-run', 'Dry run'],
  ['letters', 'Letters'],
] as const;

for (const [path, title] of screens) {
  test(`renders ${title}`, async ({ page }) => {
    await page.goto(`/${path}`);
    await expect(page.getByTestId('page-title')).toHaveText(title);
    await expect(page.getByTestId(`nav-${path}`)).toBeVisible();
  });
}

test('shows the ten-screen navigation and no dispatch board', async ({ page }) => {
  await page.goto('/dashboard');
  await expect(page.locator('nav a')).toHaveCount(10);
  await expect(page.getByText('No dispatch board')).toBeVisible();
});
