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

// 1. Company administrator sees Trips and can read details, but cannot create.
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'company@acme.example', 'Company@12345');

  const nav = (await page.locator('[data-testid="main-nav"] a').allTextContents()).map((t) =>
    t.trim(),
  );
  check('company admin sees the Trips menu', nav.includes('Trips'), nav.join(','));

  await page.goto('/trips');
  await page.waitForSelector('[data-testid="trips-table"]', { timeout: 15000 });
  const rows = await page.locator('[data-testid="trips-table"] tbody tr').count();
  check('company admin sees the trip list', rows > 0, `${rows} rows`);
  check(
    'company admin cannot create a trip',
    (await page.locator('[data-testid="new-trip"]').count()) === 0,
  );

  await page.locator('[data-testid="trip-details"]').first().click();
  const detail = page.locator('[data-testid="trip-detail"]');
  await detail.waitFor({ state: 'visible', timeout: 15000 });
  const text = (await detail.textContent()).replace(/\s+/g, ' ');
  check('company admin sees trip details', text.includes('Planned start'));
  check(
    'trip details show assignment or empty state',
    text.includes('Assignment') || text.includes('no assignment'),
  );
  await detail.getByRole('button', { name: 'Close' }).click();
  await context.close();
}

// 2. Fleet manager creates a trip from the Trips screen.
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  await signIn(page, 'fleet@acme.example', 'Fleet@12345');
  await page.goto('/trips');
  await page.waitForSelector('[data-testid="trips-table"]', { timeout: 15000 });

  check(
    'fleet manager sees New trip',
    (await page.locator('[data-testid="new-trip"]').count()) === 1,
  );
  await page.locator('[data-testid="new-trip"]').click();
  const reference = await page.inputValue('#new-trip-reference');
  await page.fill('#new-trip-origin', 'Dhaka Depot');
  await page.fill('#new-trip-destination', 'Sylhet');
  await page.fill('#new-trip-notes', 'Via Bhaluka');
  await page.locator('[data-testid="save-trip"]').click();
  await page.waitForFunction(
    () => document.querySelector('[data-testid="trips-notice"]')?.textContent?.includes('created'),
    { timeout: 15000 },
  );
  check('fleet manager created a trip', true, reference);

  const row = page.locator('[data-testid="trips-table"] tbody tr', { hasText: reference });
  await row.first().waitFor({ state: 'visible', timeout: 15000 });
  check('new trip appears in the list', (await row.count()) === 1);

  await row.locator('[data-testid="trip-details"]').click();
  const detail = page.locator('[data-testid="trip-detail"]');
  await detail.waitFor({ state: 'visible', timeout: 15000 });
  const dialog = await page.locator('[role="dialog"]').textContent();
  check('new trip details open', dialog.includes(reference) && dialog.includes('Planned start'));
  check(
    'new trip details show the route',
    dialog.includes('Dhaka Depot') && dialog.includes('Sylhet'),
  );
  await context.close();
}

// 3. Shell is not cached forever.
{
  const context = await browser.newContext({ baseURL: base });
  const page = await context.newPage();
  const response = await page.request.get('/');
  const cache = response.headers()['cache-control'] ?? '';
  check(
    'app shell is revalidated',
    cache.includes('no-cache') || cache.includes('no-store'),
    cache,
  );
  await context.close();
}

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
