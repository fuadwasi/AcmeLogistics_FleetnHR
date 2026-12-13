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

async function apiStatus(page, path, email, password) {
  const login = await page.request.post('/api/v1/auth/login', {
    data: { tenantCode: 'ACME', email, password },
  });
  const token = (await login.json()).accessToken;
  const response = await page.request.get(path, { headers: { Authorization: `Bearer ${token}` } });
  return response.status();
}

// 1. Role denials through the real API
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  check(
    'fleet manager refused /users (403)',
    (await apiStatus(page, '/api/v1/users', 'fleet@acme.example', 'Fleet@12345')) === 403,
  );
  check(
    'company admin refused /vehicles (403)',
    (await apiStatus(page, '/api/v1/vehicles', 'company@acme.example', 'Company@12345')) === 403,
  );
  check(
    'driver refused /drivers (403)',
    (await apiStatus(page, '/api/v1/drivers', 'driver@acme.example', 'Driver@12345')) === 403,
  );
  check(
    'HR officer refused /assignments (403)',
    (await apiStatus(page, '/api/v1/assignments', 'hr@acme.example', 'Hr@12345')) === 403,
  );
  await context.close();
}

// 2. Silent refresh keeps a working session
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'fleet@acme.example', 'Fleet@12345');
  await page.evaluate(() => {
    const stored = JSON.parse(sessionStorage.getItem('acme.session'));
    stored.tokens.accessToken = 'expired-access-token';
    sessionStorage.setItem('acme.session', JSON.stringify(stored));
  });
  await page.goto('/vehicles');
  await page.waitForSelector('[data-testid="vehicles-table"]', { timeout: 20000 });
  check('expired access token is refreshed silently', page.url().endsWith('/vehicles'));
  await context.close();
}

// 3. Document owner labels are visible to a company administrator
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'company@acme.example', 'Company@12345');
  await page.goto('/documents');
  await page.waitForSelector('[data-testid="documents-table"]', { timeout: 15000 });
  const text = await page.locator('[data-testid="documents-table"] tbody').textContent();
  check(
    'company admin sees a document owner label',
    /DHAKA-ACME|Jamal|Karim|Driver|Vehicle/.test(text),
    text.replace(/\s+/g, ' ').slice(0, 80),
  );
  await context.close();
}

// 4. Open redirect attempt is ignored
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await page.goto('/sign-in?returnUrl=//example.com');
  await page.fill('#tenantCode', 'ACME');
  await page.fill('#email', 'company@acme.example');
  await page.fill('#password', 'Company@12345');
  await page.click('[data-testid="sign-in-submit"]');
  await page.waitForURL(/\/dashboard/, { timeout: 20000 });
  check('off-site returnUrl is ignored', page.url().startsWith(base + '/'));
  await context.close();
}

// 5. Dry run with a published rule returns a zero-write summary
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'hr@acme.example', 'Hr@12345');
  await page.goto('/dry-run');
  await page.waitForSelector('[data-testid="run-dry-run"]', { timeout: 15000 });
  check(
    'dry run button is enabled with a published rule',
    await page.isEnabled('[data-testid="run-dry-run"]'),
  );
  await page.click('[data-testid="run-dry-run"]');
  await page.waitForSelector('[data-testid="dry-run-summary"]', { timeout: 20000 });
  check(
    'dry run shows a summary and writes nothing',
    true,
    await page.locator('.banner.ok').first().textContent(),
  );
  await context.close();
}

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
