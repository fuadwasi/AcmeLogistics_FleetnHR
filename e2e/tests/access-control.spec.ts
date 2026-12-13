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

    if (path === '/api/v1/dispatch/options') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          drivers: [
            {
              id: 'driver-ok',
              nameEn: 'Eligible Driver',
              nameBn: '????? ????????',
              code: 'D-OK',
              licenceStatus: 'valid',
              eligible: true,
              reason: null,
            },
            {
              id: 'driver-bad',
              nameEn: 'Expired Driver',
              nameBn: '??????????????',
              code: 'D-BAD',
              licenceStatus: 'expired',
              eligible: false,
              reason: 'Licence expired',
            },
          ],
          vehicles: [
            {
              id: 'vehicle-1',
              registration: 'DHAKA-TEST-1',
              registrationStatus: 'valid',
              insuranceStatus: 'valid',
              eligible: true,
              reason: null,
            },
          ],
          driversHidden: 1,
          vehiclesHidden: 0,
        }),
      });
      return;
    }

    if (path === '/api/v1/trips' && request.method() === 'POST') {
      const payload = request.postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ id: 'trip-new', status: 'planned', ...payload }),
      });
      return;
    }

    if (path === '/api/v1/trips') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'trip-1',
              reference: 'TRIP-TEST-01',
              status: 'planned',
              plannedStartUtc: '2026-12-15T04:00:00Z',
              plannedEndUtc: '2026-12-15T06:00:00Z',
              startedAtUtc: null,
              completedAtUtc: null,
            },
          ],
          page: 1,
          pageSize: 50,
          total: 1,
        }),
      });
      return;
    }

    if (path.startsWith('/api/v1/trips/') && request.method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 'trip-1',
          reference: 'TRIP-TEST-01',
          status: 'assigned',
          plannedStartUtc: '2026-12-15T04:00:00Z',
          plannedEndUtc: '2026-12-15T06:00:00Z',
          startedAtUtc: null,
          completedAtUtc: null,
          assignment: {
            id: 'assignment-1',
            status: 'active',
            checkedAtUtc: '2026-12-15T04:00:00Z',
            driverId: 'driver-ok',
            driverName: 'Eligible Driver',
            driverCode: 'D-OK',
            vehicleId: 'vehicle-1',
            vehicleRegistration: 'DHAKA-TEST-1',
            eligibility: {
              isEligible: true,
              checkedAtDhaka: '2026-12-15',
              documents: [
                { type: 'licence', status: 'valid', expiryDate: '2027-01-01', reason: null },
              ],
            },
          },
        }),
      });
      return;
    }

    if (path === '/api/v1/documents/doc-1/file') {
      await route.fulfill({
        status: 200,
        contentType: 'application/pdf',
        body: '%PDF-1.4 test',
      });
      return;
    }

    if (path === '/api/v1/documents') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'doc-1',
              driverId: null,
              vehicleId: 'vehicle-1',
              documentType: 'registration',
              number: 'w4235345234523',
              issueDate: '2026-12-13',
              expiryDate: '2027-12-13',
              isActive: true,
              status: 'valid',
              owner: 'DHAKA-ACME-002',
              fileName: 'scan.pdf',
              contentType: 'application/pdf',
              fileSize: 13,
              hasFile: true,
            },
          ],
          page: 1,
          pageSize: 10,
          total: 1,
        }),
      });
      return;
    }

    if (path === '/api/v1/users' && request.method() === 'POST') {
      const payload = request.postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ id: 'user-new', isActive: true, ...payload }),
      });
      return;
    }

    if (path.startsWith('/api/v1/vehicles')) {
      const vehicle = {
        id: 'vehicle-1',
        registration: 'DHAKA-TEST-1',
        make: 'Volvo',
        model: 'FH',
        year: 2024,
        isActive: true,
      };
      if (request.method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ items: [vehicle], page: 1, pageSize: 10, total: 1 }),
        });
        return;
      }

      const payload = request.postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: request.method() === 'POST' ? 201 : 200,
        contentType: 'application/json',
        body: JSON.stringify({ ...vehicle, ...payload }),
      });
      return;
    }

    if (path === '/api/v1/tenants' && request.method() === 'POST') {
      const payload = request.postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ id: 'tenant-new', ...payload }),
      });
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

test('company administrator creates a user with an employee ID', async ({ page }) => {
  let posted: Record<string, unknown> | null = null;
  await mockApi(page);
  page.on('request', (request) => {
    if (request.url().endsWith('/api/v1/users') && request.method() === 'POST') {
      posted = request.postDataJSON() as Record<string, unknown>;
    }
  });

  await signIn(page, 'company@acme.example');
  await page.goto('/users');
  await page.waitForSelector('[data-testid="users-table"]');
  await page.locator('[data-testid="new-user"]').click();
  await page.fill('#u-employee', 'EMP-ACME-777');
  await page.fill('#u-name', 'New Employee');
  await page.fill('#u-email', 'new.employee@acme.example');
  await page.fill('#u-password', 'Test@12345');
  await page.locator('[data-testid="save-user"]').click();

  await expect(page.locator('.banner.ok')).toContainText('New Employee created');
  expect(posted).not.toBeNull();
  expect(posted!.employeeId).toBe('EMP-ACME-777');
});

test('fleet manager edits a vehicle from the modal form', async ({ page }) => {
  let updated: Record<string, unknown> | null = null;
  await mockApi(page);
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/vehicles/vehicle-1') && request.method() === 'PUT') {
      updated = request.postDataJSON() as Record<string, unknown>;
    }
  });

  await signIn(page, 'fleet@acme.example');
  await page.goto('/vehicles');
  await page.waitForSelector('[data-testid="vehicles-table"]');
  await page.getByRole('button', { name: 'Edit' }).click();
  await expect(page.locator('[data-testid="vehicle-form"]')).toBeVisible();
  await page.fill('#make', 'Scania');
  await page.locator('[data-testid="save-vehicle"]').click();

  await expect(page.locator('.banner.ok')).toContainText('updated');
  expect(updated).not.toBeNull();
  expect(updated!.make).toBe('Scania');
});

test('platform administrator creates a company', async ({ page }) => {
  let posted: Record<string, unknown> | null = null;
  await mockApi(page);
  page.on('request', (request) => {
    if (request.url().endsWith('/api/v1/tenants') && request.method() === 'POST') {
      posted = request.postDataJSON() as Record<string, unknown>;
    }
  });

  await signIn(page, 'admin@acme.example');
  await page.goto('/tenants');
  await page.waitForSelector('[data-testid="tenants-table"]');
  await page.locator('[data-testid="new-company"]').click();
  await page.fill('#t-code', 'EAST');
  await page.fill('#t-name', 'East Transport');
  await page.locator('[data-testid="save-company"]').click();

  await expect(page.locator('.banner.ok')).toContainText('East Transport created');
  expect(posted).not.toBeNull();
  expect(posted!.code).toBe('EAST');
});

test('documents form offers an optional attachment', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'fleet@acme.example');
  await page.goto('/documents');
  await page.locator('[data-testid="new-document"]').click();

  const input = page.locator('#doc-file');
  await expect(input).toBeVisible();
  await expect(input).toHaveAttribute('type', 'file');
  await expect(input).toHaveAttribute('accept', /application\/pdf/);
});

test('document attachment renders in the viewer without a sanitizer error', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await mockApi(page);
  await signIn(page, 'fleet@acme.example');
  await page.goto('/documents');
  await page.waitForSelector('[data-testid="documents-table"]');

  await page.locator('[data-testid="view-file"]').click();

  const frame = page.locator('[data-testid="file-viewer"] iframe');
  await expect(frame).toBeVisible();
  await expect(frame).toHaveAttribute('src', /^blob:/);
  expect(pageErrors).toEqual([]);
});

test('dispatch hides drivers with an invalid licence', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'fleet@acme.example');
  await page.goto('/dispatch');
  await page.waitForSelector(
    '[data-testid="assignments-table"], [data-testid="no-eligible"], .empty',
  );

  const driverOptions = await page
    .locator('[data-testid="driver-select"] option')
    .allTextContents();
  expect(driverOptions.length).toBe(2);
  expect(driverOptions.join(' ')).toContain('Eligible Driver');
  expect(driverOptions.join(' ')).not.toContain('Expired Driver');
  await expect(page.getByText('1 driver(s) and 0 vehicle(s)')).toBeVisible();
});

test('fleet manager creates a trip from the modal', async ({ page }) => {
  let posted: Record<string, unknown> | null = null;
  await mockApi(page);
  page.on('request', (request) => {
    if (request.url().endsWith('/api/v1/trips') && request.method() === 'POST') {
      posted = request.postDataJSON() as Record<string, unknown>;
    }
  });

  await signIn(page, 'fleet@acme.example');
  await page.goto('/dispatch');
  await page.locator('[data-testid="new-trip"]').click();
  await expect(page.locator('[data-testid="trip-form"]')).toBeVisible();
  await page.locator('[data-testid="save-trip"]').click();

  await expect(page.locator('[data-testid="dispatch-notice"]')).toContainText('created');
  expect(posted).not.toBeNull();
  expect(String(posted!.reference)).toContain('TRIP-');
});

test('trip details open in a popup', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'fleet@acme.example');
  await page.goto('/dispatch');
  await page.waitForSelector('[data-testid="trips-table"]');
  await page.locator('[data-testid="trip-details"]').first().click();

  const detail = page.locator('[data-testid="trip-detail"]');
  await expect(detail).toBeVisible();
  await expect(detail).toContainText('Eligible Driver');
  await expect(detail).toContainText('DHAKA-TEST-1');
  await expect(detail).toContainText('assigned');
});

test('company administrator can read trips and details but cannot create them', async ({
  page,
}) => {
  await mockApi(page);
  await signIn(page, 'company@acme.example');

  const nav = (await page.locator('[data-testid="main-nav"] a').allTextContents()).map((label) =>
    label.trim(),
  );
  expect(nav).toContain('Trips');
  expect(nav).not.toContain('Dispatch');

  await page.goto('/trips');
  await page.waitForSelector('[data-testid="trips-table"]');
  await expect(page.locator('[data-testid="new-trip"]')).toHaveCount(0);

  await page.locator('[data-testid="trip-details"]').first().click();
  const detail = page.locator('[data-testid="trip-detail"]');
  await expect(detail).toBeVisible();
  await expect(detail).toContainText('Eligible Driver');
  await expect(detail).toContainText('DHAKA-TEST-1');
  await expect(detail).toContainText('Eligibility snapshot');
});

test('fleet manager creates a trip from the Trips screen', async ({ page }) => {
  let posted: Record<string, unknown> | null = null;
  await mockApi(page);
  page.on('request', (request) => {
    if (request.url().endsWith('/api/v1/trips') && request.method() === 'POST') {
      posted = request.postDataJSON() as Record<string, unknown>;
    }
  });

  await signIn(page, 'fleet@acme.example');
  await page.goto('/trips');
  await page.locator('[data-testid="new-trip"]').click();
  await expect(page.locator('[data-testid="trip-form"]')).toBeVisible();
  await page.locator('[data-testid="save-trip"]').click();

  await expect(page.locator('[data-testid="trips-notice"]')).toContainText('created');
  expect(posted).not.toBeNull();
  expect(String(posted!.reference)).toContain('TRIP-');
});
