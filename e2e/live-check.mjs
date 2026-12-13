import { chromium } from '@playwright/test';

const base = 'https://erp.radiowavehub.com';
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok, extra });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' :: ' + extra : ''}`);
};

const browser = await chromium.launch();

async function newPage() {
  const context = await browser.newContext({ baseURL: base, ignoreHTTPSErrors: false });
  const page = await context.newPage();
  return { context, page };
}

async function signIn(page, email, password) {
  await page.goto('/sign-in');
  await page.fill('#tenantCode', 'ACME');
  await page.fill('#email', email);
  await page.fill('#password', password);
  await page.click('[data-testid="sign-in-submit"]');
}

async function navOf(page) {
  return (await page.locator('[data-testid="main-nav"] a').allTextContents()).map((t) => t.trim());
}

// 1. Guest
{
  const { context, page } = await newPage();
  await page.goto('/users');
  await page.waitForURL(/\/sign-in/, { timeout: 15000 });
  check('guest deep link redirects to sign-in', page.url().includes('/sign-in'), page.url());
  check('guest sees no data table', (await page.locator('table').count()) === 0);
  check('guest sees no navigation', (await page.locator('[data-testid="main-nav"]').count()) === 0);
  const response = await page.request.get('/api/v1/users');
  check('guest API call is 401', response.status() === 401, String(response.status()));
  await context.close();
}

// 2. Company administrator
{
  const { context, page } = await newPage();
  await signIn(page, 'company@acme.example', 'Company@12345');
  await page.waitForURL(/\/dashboard/, { timeout: 20000 });
  const nav = await navOf(page);
  check('company admin sees Users', nav.includes('Users'), nav.join(','));
  check('company admin does not see Dispatch', !nav.includes('Dispatch'));
  check('company admin does not see Rules', !nav.includes('Rules'));
  check('company admin does not see Vehicles', !nav.includes('Vehicles'));

  await page.goto('/users');
  await page.waitForSelector('[data-testid="users-table"]', { timeout: 15000 });
  const userRows = await page.locator('[data-testid="users-table"] tbody tr').count();
  check('company admin sees real user rows', userRows >= 4, `${userRows} rows`);
  const hasPlatform = await page.locator('[data-testid="users-table"] tbody').textContent();
  check('company admin does not see platform admin', !hasPlatform.includes('platform admin'));

  await page.goto('/dispatch');
  await page.waitForURL(/\/forbidden/, { timeout: 15000 });
  check('company admin blocked from dispatch', page.url().includes('/forbidden'));
  await context.close();
}

// 3. Fleet manager
{
  const { context, page } = await newPage();
  await signIn(page, 'fleet@acme.example', 'Fleet@12345');
  await page.waitForURL(/\/dashboard/, { timeout: 20000 });
  const nav = await navOf(page);
  check('fleet manager sees Vehicles', nav.includes('Vehicles'), nav.join(','));
  check('fleet manager sees Dispatch', nav.includes('Dispatch'));
  check('fleet manager does not see Users', !nav.includes('Users'));
  check('fleet manager does not see Rules', !nav.includes('Rules'));

  await page.goto('/vehicles');
  await page.waitForSelector('[data-testid="vehicles-table"]', { timeout: 15000 });
  const vehicleRows = await page.locator('[data-testid="vehicles-table"] tbody tr').count();
  check('fleet manager sees seeded vehicles', vehicleRows > 0, `${vehicleRows} rows`);

  await page.goto('/users');
  await page.waitForURL(/\/forbidden/, { timeout: 15000 });
  check('fleet manager blocked from users', page.url().includes('/forbidden'));
  await context.close();
}

// 4. HR officer
{
  const { context, page } = await newPage();
  await signIn(page, 'hr@acme.example', 'Hr@12345');
  await page.waitForURL(/\/dashboard/, { timeout: 20000 });
  const nav = await navOf(page);
  check(
    'HR sees Rules and Letters',
    nav.includes('Rules') && nav.includes('Letters'),
    nav.join(','),
  );
  check('HR does not see Vehicles', !nav.includes('Vehicles'));

  await page.goto('/vehicles');
  await page.waitForURL(/\/forbidden/, { timeout: 15000 });
  check('HR blocked from vehicles', page.url().includes('/forbidden'));
  await context.close();
}

// 5. Driver
{
  const { context, page } = await newPage();
  await signIn(page, 'driver@acme.example', 'Driver@12345');
  await page.waitForURL(/\/no-access/, { timeout: 20000 });
  check('driver refused the console', page.url().includes('/no-access'));
  await context.close();
}

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
