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

    if (path === '/api/v1/dashboard/summary') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          expiringDocuments: [
            {
              id: 'doc-x',
              documentType: 'licence',
              number: 'LIC-1',
              owner: 'Karim',
              expiryDate: '2026-12-20',
              status: 'expiring',
            },
          ],
          pendingLetters: [
            {
              id: 'letter-1',
              subject: 'Pending letter',
              language: 'bn',
              status: 'queued',
              issuedAtUtc: '2026-12-14T00:00:00Z',
            },
          ],
          deadLetters: [
            {
              id: 'letter-2',
              subject: 'Dead letter',
              language: 'en',
              status: 'dead_letter',
              issuedAtUtc: '2026-12-13T00:00:00Z',
            },
          ],
          counts: { expiringDocuments: 1, pendingLetters: 1, deadLetters: 1 },
        }),
      });
      return;
    }

    if (path === '/api/v1/templates') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'tpl-en',
              code: 'LICENCE_WARNING',
              language: 'en',
              version: 1,
              isApproved: true,
              approvedAtUtc: null,
            },
            {
              id: 'tpl-bn',
              code: 'LICENCE_WARNING',
              language: 'bn',
              version: 1,
              isApproved: true,
              approvedAtUtc: null,
            },
          ],
          page: 1,
          pageSize: 100,
          total: 2,
        }),
      });
      return;
    }

    if (path === '/api/v1/warnings') {
      await route.fulfill({
        status: request.method() === 'POST' ? 201 : 200,
        contentType: 'application/json',
        body: JSON.stringify(
          request.method() === 'POST'
            ? { id: 'warning-new', driverId: 'driver-ok', reason: 'Recorded' }
            : {
                items: [
                  {
                    id: 'warning-1',
                    driverId: 'driver-ok',
                    driverName: 'Eligible Driver',
                    driverCode: 'D-OK',
                    reason: 'Late departure',
                    createdAtUtc: '2026-12-14T00:00:00Z',
                  },
                ],
                page: 1,
                pageSize: 20,
                total: 1,
              },
        ),
      });
      return;
    }

    if (path === '/api/v1/rules' && request.method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'rule-draft',
              ruleKey: 'lineage-1',
              version: 1,
              name: 'Draft rule',
              eventType: 'licence_expiry',
              documentType: 'licence',
              direction: 'before',
              offsetDays: 14,
              coolDownDays: 30,
              templateCode: 'LICENCE_WARNING',
              recipientRoles: 'driver',
              status: 'draft',
              publishedAtUtc: null,
              disabledAtUtc: null,
            },
            {
              id: 'rule-live',
              ruleKey: 'lineage-2',
              version: 1,
              name: 'Published rule',
              eventType: 'licence_expiry',
              documentType: 'licence',
              direction: 'before',
              offsetDays: 14,
              coolDownDays: 30,
              templateCode: 'LICENCE_WARNING',
              recipientRoles: 'driver',
              status: 'published',
              publishedAtUtc: '2026-12-13T00:00:00Z',
              disabledAtUtc: null,
            },
          ],
          page: 1,
          pageSize: 50,
          total: 2,
        }),
      });
      return;
    }

    if (path.endsWith('/dry-run')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          rule: 'Published rule',
          from: '2026-12-14',
          to: '2027-02-12',
          candidates: [
            {
              driverId: 'driver-ok',
              driverName: 'Eligible Driver',
              driverNameBn: 'যোগ্য',
              documentType: 'licence',
              documentNumber: 'LIC-1',
              subjectReference: 'licence:LIC-1',
              fireDate: '2026-12-20',
              language: 'en',
              wouldSend: true,
              suppressed: false,
              reason: null,
            },
          ],
          summary: { wouldSend: 1, suppressed: 0, skipped: 0 },
        }),
      });
      return;
    }

    if (path === '/api/v1/assignments' && request.method() === 'POST') {
      await route.fulfill({
        status: 409,
        contentType: 'application/problem+json',
        body: JSON.stringify({
          title: 'DOCUMENT_EXPIRED',
          status: 409,
          code: 'DOCUMENT_EXPIRED',
          detail: 'The registration is not valid in Dhaka.',
        }),
      });
      return;
    }

    if (
      path.endsWith('/new-version') ||
      path.endsWith('/run') ||
      path.endsWith('/disable') ||
      path.endsWith('/publish') ||
      path.endsWith('/validate')
    ) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(
          path.endsWith('/run')
            ? { issued: 1, suppressed: 0, skipped: 0 }
            : path.endsWith('/validate')
              ? { valid: true, errors: [] }
              : { ok: true },
        ),
      });
      return;
    }

    if (path.endsWith('/versions')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          { id: 'rule-live', version: 2, status: 'draft', publishedAtUtc: null },
          {
            id: 'rule-old',
            version: 1,
            status: 'superseded',
            publishedAtUtc: '2026-12-01T00:00:00Z',
          },
        ]),
      });
      return;
    }

    if (path.match(/^\/api\/v1\/letters\/[0-9a-z-]+\/print$/)) {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<html><body><h1>Print letter</h1><p>Body</p></body></html>',
      });
      return;
    }

    if (path.match(/^\/api\/v1\/letters\/[0-9a-z-]+$/)) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          letter: {
            id: 'letter-1',
            driverId: 'driver-ok',
            eventType: 'licence_expiry',
            subjectReference: 'licence:LIC-1:2026-01-01',
            language: 'en',
            subject: 'Print letter',
            body: 'Body text',
            status: 'queued',
            issuedAtUtc: '2026-12-14T00:00:00Z',
            ruleId: 'rule-live',
          },
          attempts: [],
        }),
      });
      return;
    }

    if (path === '/api/v1/letters') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: 'letter-1',
              driverId: 'driver-ok',
              eventType: 'licence_expiry',
              subjectReference: 'ref',
              language: 'en',
              subject: 'Print letter',
              status: 'queued',
              issuedAtUtc: '2026-12-14T00:00:00Z',
            },
          ],
          page: 1,
          pageSize: 20,
          total: 1,
        }),
      });
      return;
    }

    if (path.startsWith('/api/v1/rules/') && request.method() === 'PUT') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      });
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
              origin: 'Dhaka Depot',
              destination: 'Chattogram',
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
          origin: 'Dhaka Depot',
          destination: 'Chattogram',
          routeNotes: 'Via Cumilla; 264 km',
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
  await expect(detail).toContainText('Dhaka Depot');
  await expect(detail).toContainText('Chattogram');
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
  await page.fill('#new-trip-destination', 'Sylhet');
  await page.locator('[data-testid="save-trip"]').click();

  await expect(page.locator('[data-testid="trips-notice"]')).toContainText('created');
  expect(posted).not.toBeNull();
  expect(String(posted!.reference)).toContain('TRIP-');
  expect(posted!.origin).toBe('Dhaka Depot');
  expect(posted!.destination).toBe('Sylhet');
});

test('HR edits a draft rule, runs a published rule and disables with a reason', async ({
  page,
}) => {
  const calls: string[] = [];
  await mockApi(page);
  page.on('request', (request) => {
    const url = request.url();
    if (request.method() !== 'GET' && url.includes('/api/v1/rules/')) {
      calls.push(`${request.method()} ${new URL(url).pathname}`);
    }
  });

  await signIn(page, 'hr@acme.example');
  await page.goto('/rules');
  await page.waitForSelector('[data-testid="rules-table"]');

  const draftRow = page.locator('[data-testid="rules-table"] tbody tr', { hasText: 'Draft rule' });
  await draftRow.getByRole('button', { name: 'Edit' }).click();
  await page.fill('#r-offset', '21');
  await page.locator('[data-testid="save-rule"]').click();
  await expect(page.locator('[data-testid="rules-notice"]')).toContainText('saved');
  expect(calls).toContain('PUT /api/v1/rules/rule-draft');

  const liveRow = page.locator('[data-testid="rules-table"] tbody tr', {
    hasText: 'Published rule',
  });
  await liveRow.locator('[data-testid="run-rule"]').click();
  await expect(page.locator('[data-testid="rules-notice"]')).toContainText('issued 1');
  expect(calls).toContain('POST /api/v1/rules/rule-live/run');

  await liveRow.locator('[data-testid="rule-history"]').click();
  const versions = page.locator('[data-testid="versions-table"]');
  await expect(versions).toBeVisible();
  await expect(versions).toContainText('2');
  await page.getByRole('button', { name: 'Close', exact: true }).click();

  await liveRow.locator('[data-testid="disable-rule"]').click();
  await page.fill('#disable-reason', 'Policy replaced');
  await page.locator('[data-testid="confirm-disable"]').click();
  await expect(page.locator('[data-testid="rules-notice"]')).toContainText('disabled');
  expect(calls).toContain('POST /api/v1/rules/rule-live/disable');
});

test('HR opens the print view for a letter', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'hr@acme.example');
  await page.goto('/letters');
  await page.waitForSelector('[data-testid="letters-table"]');

  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.locator('[data-testid="letter-detail"]')).toBeVisible();
  await page.locator('[data-testid="print-letter"]').click();

  const frame = page.locator('iframe[title="Print view"]');
  await expect(frame).toBeVisible();
  await expect(frame).toHaveAttribute('src', /^blob:/);
});

test('dashboard shows expiring, pending and dead-letter lists', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'company@acme.example');
  await expect(page.getByText('Expiring documents')).toBeVisible();
  await expect(page.getByText('Pending letters')).toBeVisible();
  await expect(page.getByText('Dead letters')).toBeVisible();
  await expect(page.getByText('Dead letter', { exact: true })).toBeVisible();
});

test('dispatch refuses an assignment and shows the reason', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'fleet@acme.example');
  await page.goto('/dispatch');
  await page.waitForSelector('[data-testid="trips-table"]');
  await page.waitForFunction(
    () => document.querySelectorAll('[data-testid="driver-select"] option').length > 1,
    { timeout: 15000 },
  );

  await page.selectOption('#trip', { index: 1 });
  await page.selectOption('[data-testid="driver-select"]', { index: 1 });
  await page.selectOption('[data-testid="vehicle-select"]', { index: 1 });
  await page.locator('[data-testid="assign-trip"]').click();

  await expect(page.locator('[data-testid="dispatch-error"]')).toContainText('not valid in Dhaka');
  await expect(page.locator('[data-testid="dispatch-notice"]')).toHaveCount(0);
});

test('dry run shows the would-send summary', async ({ page }) => {
  await mockApi(page);
  await signIn(page, 'hr@acme.example');
  await page.goto('/dry-run');
  await page.waitForSelector('[data-testid="run-dry-run"]');

  await page.locator('[data-testid="run-dry-run"]').click();

  const summary = page.locator('[data-testid="dry-run-summary"]');
  await expect(summary).toBeVisible();
  await expect(summary).toContainText('1');
  await expect(page.getByText('Nothing was written or sent.')).toBeVisible();
});
