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

async function token(page) {
  return page.evaluate(() => JSON.parse(sessionStorage.getItem('acme.session')).tokens.accessToken);
}

// 1. Platform administrator
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'admin@acme.example', 'Admin@12345');
  const nav = (await page.locator('[data-testid="main-nav"] a').allTextContents()).map((t) =>
    t.trim(),
  );
  check('platform admin sees Companies', nav.includes('Companies'), nav.join(','));
  await page.goto('/tenants');
  await page.waitForSelector('[data-testid="tenants-table"]', { timeout: 15000 });
  const rows = await page.locator('[data-testid="tenants-table"] tbody tr').count();
  check('platform admin sees all companies', rows >= 3, `${rows} rows`);
  await context.close();
}

// 2. Session survives a reload
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'fleet@acme.example', 'Fleet@12345');
  await page.goto('/vehicles');
  await page.waitForSelector('[data-testid="vehicles-table"]', { timeout: 15000 });
  await page.reload();
  await page.waitForSelector('[data-testid="vehicles-table"]', { timeout: 15000 });
  check('session survives a reload', page.url().endsWith('/vehicles'));
  await context.close();
}

// 3. Tampered token is rejected and the session cleared
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'fleet@acme.example', 'Fleet@12345');
  await page.evaluate(() => {
    const stored = JSON.parse(sessionStorage.getItem('acme.session'));
    stored.tokens.accessToken = 'tampered-token';
    stored.tokens.refreshToken = 'tampered-refresh';
    sessionStorage.setItem('acme.session', JSON.stringify(stored));
  });
  await page.goto('/vehicles');
  await page.waitForURL(/\/sign-in/, { timeout: 20000 });
  check('tampered token redirects to sign-in', page.url().includes('/sign-in'));
  await context.close();
}

// 4. Company administrator cannot escalate through the API
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'company@acme.example', 'Company@12345');
  const accessToken = await token(page);
  const response = await page.request.post('/api/v1/users', {
    headers: { Authorization: `Bearer ${accessToken}` },
    data: {
      name: 'Escalation Attempt',
      email: `escalate-${Date.now()}@acme.example`,
      role: 'platform_admin',
      password: 'Test@12345',
    },
  });
  const body = await response.json();
  check(
    'platform role grant is refused (403)',
    response.status() === 403,
    String(response.status()),
  );
  check('refusal names the role rule', body.code === 'ROLE_NOT_GRANTABLE', body.code);
  await context.close();
}

// 5. Fleet manager can create and deactivate a vehicle through the UI
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'fleet@acme.example', 'Fleet@12345');
  await page.goto('/vehicles');
  await page.waitForSelector('[data-testid="vehicles-table"]', { timeout: 15000 });

  const registration = `LIVE-${Date.now().toString().slice(-6)}`;
  await page.getByRole('button', { name: 'New vehicle' }).click();
  await page.fill('#reg', registration);
  await page.fill('#make', 'Volvo');
  await page.fill('#model', 'FH');
  await page.fill('#year', '2024');
  await page.click('[data-testid="create-vehicle"]');
  await page.waitForSelector('.banner.ok', { timeout: 15000 });
  check('fleet manager created a vehicle', true, registration);

  await page.fill('#vehicle-search', registration);
  await page.getByRole('button', { name: 'Search' }).click();
  await page.waitForTimeout(800);
  const row = page.locator('[data-testid="vehicles-table"] tbody tr', { hasText: registration });
  check('created vehicle is listed', (await row.count()) === 1);

  await row.getByRole('button', { name: 'Deactivate' }).click();
  await page.waitForTimeout(800);
  const inactive = await page
    .locator('[data-testid="vehicles-table"] tbody tr', { hasText: registration })
    .textContent();
  check('vehicle can be deactivated', inactive.includes('Inactive'), inactive.trim().slice(0, 60));
  await context.close();
}

// 6. Sign-in page leaks no seeded credentials
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await page.goto('/sign-in');
  const content = await page.content();
  check('sign-in page shows no seeded e-mail', !content.includes('@acme.example'));
  check('sign-in page shows no seeded password', !content.includes('Admin@12345'));
  await context.close();
}

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
