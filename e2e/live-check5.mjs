import { chromium } from '@playwright/test';

const base = 'https://erp.radiowavehub.com';
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' :: ' + extra : ''}`);
};

const browser = await chromium.launch();

async function signIn(page, email, password) {
  await page.goto('/sign-in');
  await page.fill('#tenantCode', 'ACME');
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('[data-testid="sign-in-submit"]');
  await page.waitForURL(/\/dashboard/, { timeout: 20000 });
}

const suffix = Date.now().toString().slice(-6);

// 1. Employee IDs are visible and user create/edit works
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'company@acme.example', 'Company@12345');
  await page.goto('/users');
  await page.waitForSelector('[data-testid="users-table"]', { timeout: 15000 });

  const table = await page.locator('[data-testid="users-table"] tbody').textContent();
  check(
    'users table shows employee IDs',
    /EMP-ACME-\d{3}/.test(table),
    table.replace(/\s+/g, ' ').slice(0, 70),
  );

  const email = `live-${suffix}@acme.example`;
  await page.locator('[data-testid="new-user"]').click();
  await page.fill('#u-employee', `EMP-LIVE-${suffix}`);
  await page.fill('#u-name', 'Live User');
  await page.fill('#u-email', email);
  await page.selectOption('#u-role', 'fleet_manager');
  await page.fill('#u-password', 'Test@12345');
  await page.locator('[data-testid="save-user"]').click();
  await page.waitForSelector('.banner.ok', { timeout: 15000 });
  check('user created from the modal', true);

  await page.fill('#user-search', email);
  await page.getByRole('button', { name: 'Search' }).click();
  await page.waitForTimeout(700);
  const row = page.locator('[data-testid="users-table"] tbody tr', { hasText: email });
  check(
    'new user is listed with employee ID',
    (await row.textContent()).includes(`EMP-LIVE-${suffix}`),
  );

  await row.getByRole('button', { name: 'Edit' }).click();
  await page.fill('#u-name', 'Live User Edited');
  await page.locator('[data-testid="save-user"]').click();
  await page.waitForSelector('.banner.ok', { timeout: 15000 });
  await page.waitForTimeout(500);
  check('user edited from the modal', (await row.textContent()).includes('Live User Edited'));

  await row.getByRole('button', { name: 'Deactivate' }).click();
  await page.waitForTimeout(700);
  check('edited user deactivated', (await row.textContent()).includes('Inactive'));
  await context.close();
}

// 2. Vehicle edit from the modal
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'fleet@acme.example', 'Fleet@12345');
  await page.goto('/vehicles');
  await page.waitForSelector('[data-testid="vehicles-table"]', { timeout: 15000 });
  const first = page.locator('[data-testid="vehicles-table"] tbody tr').first();
  const registration = (await first.locator('td').first().textContent()).trim();
  const originalMake = (await first.locator('td').nth(1).textContent()).trim();
  const restoreMake = originalMake === 'Verification Make' ? 'Volvo' : originalMake;

  await first.getByRole('button', { name: 'Edit' }).click();
  await page.fill('#make', 'Verification Make');
  const firstPut = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/vehicles/') && response.request().method() === 'PUT',
    { timeout: 15000 },
  );
  await page.locator('[data-testid="save-vehicle"]').click();
  await firstPut;
  await page.fill('#vehicle-search', registration);
  await page.getByRole('button', { name: 'Search' }).click();
  await page.waitForTimeout(700);
  const updated = page.locator('[data-testid="vehicles-table"] tbody tr', {
    hasText: registration,
  });
  check(
    'vehicle edited from the modal',
    (await updated.textContent()).includes('Verification Make'),
  );

  await updated.getByRole('button', { name: 'Edit' }).click();
  await page.fill('#make', restoreMake);
  const secondPut = page.waitForResponse(
    (response) =>
      response.url().includes('/api/v1/vehicles/') && response.request().method() === 'PUT',
    { timeout: 15000 },
  );
  await page.locator('[data-testid="save-vehicle"]').click();
  await secondPut;
  await page.waitForTimeout(500);
  const restored = await page
    .locator('[data-testid="vehicles-table"] tbody tr', { hasText: registration })
    .textContent();
  check('vehicle restored to its original make', restored.includes(restoreMake), restoreMake);
  await context.close();
}

// 3. Driver create + edit from the modal
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'fleet@acme.example', 'Fleet@12345');
  await page.goto('/drivers');
  await page.waitForSelector('[data-testid="drivers-table"]', { timeout: 15000 });

  const code = `D-LIVE-${suffix}`;
  await page.locator('[data-testid="new-driver"]').click();
  await page.fill('#d-code', code);
  await page.fill('#d-name-en', 'Live Driver');
  await page.fill('#d-name-bn', 'লাইভ ড্রাইভার');
  await page.fill('#d-phone', '+8801700000123');
  await page.fill('#d-email', `live.driver.${suffix}@acme.example`);
  await page.fill('#d-licence', `LIC-LIVE-${suffix}`);
  await page.locator('[data-testid="save-driver"]').click();
  await page.waitForSelector('.banner.ok', { timeout: 15000 });
  check('driver created from the modal', true, code);

  await page.fill('#driver-search', code);
  await page.getByRole('button', { name: 'Search' }).click();
  await page.waitForTimeout(700);
  const row = page.locator('[data-testid="drivers-table"] tbody tr', { hasText: code });
  await row.getByRole('button', { name: 'Edit' }).click();
  await page.fill('#d-name-en', 'Live Driver Edited');
  await page.locator('[data-testid="save-driver"]').click();
  await page.waitForSelector('.banner.ok', { timeout: 15000 });
  await page.waitForTimeout(500);
  check('driver edited from the modal', (await row.textContent()).includes('Live Driver Edited'));
  await context.close();
}

// 4. Document with an attachment, then view it
{
  const context = await browser.newContext({ baseURL: base, acceptDownloads: true });
  const page = await context.newPage();
  await signIn(page, 'fleet@acme.example', 'Fleet@12345');
  await page.goto('/documents');
  await page.waitForSelector('[data-testid="documents-table"]', { timeout: 15000 });

  await page.locator('[data-testid="new-document"]').click();
  await page.selectOption('#doc-type', 'registration');
  await page.locator('#doc-vehicle').selectOption({ index: 1 });
  await page.fill('#doc-number', `LIVE-DOC-${suffix}`);
  await page.fill('#doc-issue', '2026-01-01');
  await page.fill('#doc-expiry', '2027-01-01');
  await page.setInputFiles('#doc-file', {
    name: `registration-${suffix}.pdf`,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 live verification attachment'),
  });
  await page.locator('[data-testid="save-document"]').click();
  await page.waitForSelector('.banner.ok', { timeout: 20000 });
  check('document saved with an attachment', true);

  const row = page.locator('[data-testid="documents-table"] tbody tr', {
    hasText: `LIVE-DOC-${suffix}`,
  });
  check(
    'document row shows an attachment',
    (await row.locator('[data-testid="view-file"]').count()) === 1,
  );

  await row.locator('[data-testid="view-file"]').click();
  const viewer = page.locator('[data-testid="file-viewer"]');
  await viewer.waitFor({ state: 'visible', timeout: 15000 });
  const rendered = await viewer.locator('iframe, img').count();
  check('attachment opens in the document viewer', rendered > 0);
  await page.getByRole('button', { name: 'Close' }).click();
  await context.close();
}

// 5. Platform admin creates a company
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'admin@acme.example', 'Admin@12345');
  await page.goto('/tenants');
  await page.waitForSelector('[data-testid="tenants-table"]', { timeout: 15000 });

  const code = `V${suffix}`;
  await page.locator('[data-testid="new-company"]').click();
  await page.fill('#t-code', code);
  await page.fill('#t-name', 'Verification Co');
  await page.selectOption('#t-language', 'bn');
  await page.locator('[data-testid="save-company"]').click();
  await page.waitForSelector('.banner.ok', { timeout: 15000 });
  await page.waitForTimeout(500);
  const table = await page.locator('[data-testid="tenants-table"] tbody').textContent();
  check('company created and listed', table.includes(code), code);
  await context.close();
}

// 6. A company administrator cannot reach companies
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'company@acme.example', 'Company@12345');
  await page.goto('/tenants');
  await page.waitForURL(/\/forbidden/, { timeout: 15000 });
  check('company admin still blocked from companies', true);
  await context.close();
}

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
