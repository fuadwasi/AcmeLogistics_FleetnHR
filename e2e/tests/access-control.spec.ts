import { Page, expect, test } from '@playwright/test';

type Role = 'platform_admin' | 'company_admin' | 'fleet_manager' | 'hr_officer' | 'driver';

const roleFor: Record<string, Role> = {
  'admin@acme.example': 'platform_admin',
  'company@acme.example': 'company_admin',
  'fleet@acme.example': 'fleet_manager',
  'hr@acme.example': 'hr_officer',
  'driver@acme.example': 'driver',
};

const paged = (total = 0) => ({ items: [], page: 1, pageSize: 10, total });

async function mockApi(page: Page, options: { rejectLogin?: boolean } = {}) {
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;

    if (path === '/api/v1/auth/login') {
      if (options.rejectLogin) {
        await route.fulfill({
          status: 401,
          contentType: 'application/problem+json',
          body: JSON.stringify({
            title: 'UNAUTHENTICATED',
            detail: 'Email or password is incorrect.',
          }),
        });
        return;
      }

      const body = request.postDataJSON() as { email?: string } | null;
      const email = body?.email ?? '';
      const role = roleFor[email] ?? 'company_admin';
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: `token-${role}`,
          refreshToken: `refresh-${role}`,
          expiresIn: 900,
          user: { id: `user-${role}`, name: `${role} user`, email, role, isActive: true },
        }),
      });
      return;
    }

    if (path === '/api/v1/auth/refresh' || path === '/api/v1/auth/logout') {
      await route.fulfill({ status: 401, body: '{}' });
      return;
    }

    if (path === '/api/v1/users') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'user-1',
              name: 'Company Admin',
              email: 'company@acme.example',
              role: 'company_admin',
              isActive: true,
              createdAtUtc: '2026-01-01T00:00:00Z',
            },
          ],
          page: 1,
          pageSize: 10,
          total: 1,
        }),
      });
      return;
    }

    if (path === '/api/v1/tenants') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: 't1', code: 'ACME', name: 'Acme Logistics', defaultLanguage: 'bn' },
        ]),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(paged()),
    });
  });
}

async function signIn(page: Page, email: string, password = 'Test@12345') {
  await page.goto('/sign-in');
  await page.locator('#tenantCode').fill('ACME');
  await page.locator('#email').fill(email);
  await page.locator('#password').fill(password);
  await page.locator('[data-testid="sign-in-submit"]').click();
}

test('guest is sent to sign-in and no record is shown', async ({ page }) => {
  const dataCalls: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (url.includes('/api/') && !url.includes('/auth/')) {
      dataCalls.push(url);
    }
  });

  await page.goto('/users');

  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.locator('[data-testid="sign-in-form"]')).toBeVisible();
  await expect(page.locator('table')).toHaveCount(0);
  await expect(page.locator('[data-testid="main-nav"]')).toHaveCount(0);
  expect(dataCalls).toEqual([]);
});

test('deep links are guarded for every private route', async ({ page }) => {
  for (const path of [
    '/dashboard',
    '/vehicles',
    '/drivers',
    '/documents',
    '/dispatch',
    '/rules',
    '/dry-run',
    '/letters',
    '/audit',
    '/tenants',
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in/);
  }
});

test('sign-in failure is reported and no session is created', async ({ page }) => {
  await mockApi(page, { rejectLogin: true });
  await signIn(page, 'fleet@acme.example', 'wrong');

  await expect(page.locator('[data-testid="sign-in-error"]')).toHaveText(
    'Email or password is incorrect.',
  );
  await expect(page).toHaveURL(/\/sign-in/);
});

test('fleet manager sees fleet areas only', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'fleet@acme.example');

  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.locator('[data-testid="dashboard-role"]')).toContainText('fleet manager');

  const nav = (await page.locator('[data-testid="main-nav"] a').allTextContents()).map((label) =>
    label.trim(),
  );
  expect(nav).toEqual(
    expect.arrayContaining(['Dashboard', 'Vehicles', 'Drivers', 'Documents', 'Dispatch']),
  );
  expect(nav).not.toContain('Users');
  expect(nav).not.toContain('Rules');
  expect(nav).not.toContain('Companies');
});

test('company administrator sees users and audit, not dispatch', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'company@acme.example');

  const nav = (await page.locator('[data-testid="main-nav"] a').allTextContents()).map((label) =>
    label.trim(),
  );
  expect(nav).toEqual(
    expect.arrayContaining(['Dashboard', 'Users', 'Drivers', 'Documents', 'Audit']),
  );
  expect(nav).not.toContain('Dispatch');
  expect(nav).not.toContain('Rules');
  expect(nav).not.toContain('Vehicles');
});

test('HR officer sees letter areas only', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'hr@acme.example');

  const nav = (await page.locator('[data-testid="main-nav"] a').allTextContents()).map((label) =>
    label.trim(),
  );
  expect(nav).toEqual(
    expect.arrayContaining(['Dashboard', 'Drivers', 'Documents', 'Rules', 'Dry run', 'Letters']),
  );
  expect(nav).not.toContain('Users');
  expect(nav).not.toContain('Vehicles');
  expect(nav).not.toContain('Dispatch');
});

test('a fleet manager opening users gets a 403 page, not data', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'fleet@acme.example');

  await page.goto('/users');

  await expect(page).toHaveURL(/\/forbidden/);
  await expect(page.locator('[data-testid="forbidden-message"]')).toContainText('fleet manager');
  await expect(page.locator('table')).toHaveCount(0);
});

test('driver accounts are refused the console', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'driver@acme.example');

  await expect(page).toHaveURL(/\/no-access/);
  await expect(page.getByText('Drivers use the mobile application')).toBeVisible();
});

test('sign out clears the session and the navigation', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'company@acme.example');
  await expect(page.locator('[data-testid="main-nav"]')).toBeVisible();

  await page.locator('[data-testid="sign-out"]').click();

  await expect(page).toHaveURL(/\/sign-in/);
  await expect(page.locator('[data-testid="main-nav"]')).toHaveCount(0);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/sign-in/);
});
