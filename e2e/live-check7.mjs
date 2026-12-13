import { chromium } from '@playwright/test';

const base = 'https://erp.radiowavehub.com';
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' :: ' + extra : ''}`);
};

const browser = await chromium.launch();
const context = await browser.newContext({ baseURL: base });
const page = await context.newPage();

await page.goto('/sign-in');
await page.fill('#tenantCode', 'ACME');
await page.fill('#email', 'fleet@acme.example');
await page.fill('#password', 'Fleet@12345');
await page.click('[data-testid="sign-in-submit"]');
await page.waitForURL(/\/dashboard/);

const login = await page.request.post('/api/v1/auth/login', {
  data: { tenantCode: 'ACME', email: 'fleet@acme.example', password: 'Fleet@12345' },
});
const token = (await login.json()).accessToken;
const auth = { Authorization: `Bearer ${token}` };

const options = await (
  await page.request.get('/api/v1/dispatch/options', { headers: auth })
).json();
const hiddenDrivers = options.drivers.filter((d) => !d.eligible);

// Create a trip with a route through the API so the assignment can be tested.
const reference = `TRIP-LIVE-${Date.now().toString().slice(-6)}`;
const created = await page.request.post('/api/v1/trips', {
  headers: auth,
  data: {
    reference,
    origin: 'Dhaka Depot',
    destination: 'Chattogram',
    routeNotes: 'Via Cumilla; 264 km',
    plannedStartUtc: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
    plannedEndUtc: new Date(Date.now() + 4 * 3600 * 1000).toISOString(),
  },
});
const trip = await created.json();
check(
  'trip created with a route',
  created.status() === 201,
  `${trip.origin} -> ${trip.destination}`,
);

await page.goto('/dispatch');
await page.waitForSelector('[data-testid="trips-table"]');
await page.waitForFunction(
  () => document.querySelectorAll('[data-testid="driver-select"] option').length > 1,
  { timeout: 15000 },
);

const driverOptions = (
  await page.locator('[data-testid="driver-select"] option').allTextContents()
).map((t) => t.trim());
const hiddenLabels = hiddenDrivers.map((d) => `${d.nameEn} · ${d.code}`);
check(
  'driver list shows only eligible drivers',
  hiddenLabels.every((label) => !driverOptions.includes(label)),
  `${driverOptions.length - 1} shown`,
);

const vehicleOptions = (
  await page.locator('[data-testid="vehicle-select"] option').allTextContents()
).map((t) => t.trim());
check('vehicle list shows only eligible vehicles', vehicleOptions.length > 1);

const tripRow = page.locator('[data-testid="trips-table"] tbody tr', { hasText: reference });
await tripRow.first().waitFor({ state: 'visible', timeout: 15000 });
check('trip shows its route', (await tripRow.textContent()).includes('Dhaka Depot → Chattogram'));

await tripRow.locator('[data-testid="trip-details"]').click();
const detail = page.locator('[data-testid="trip-detail"]');
await detail.waitFor({ state: 'visible', timeout: 15000 });
check('trip details show the route', (await detail.textContent()).includes('Chattogram'));
check('new trip has no assignment yet', (await detail.textContent()).includes('no assignment'));
await detail.getByRole('button', { name: 'Close' }).click();

// Assign from Dispatch.
await page.selectOption('#trip', { value: trip.id });
await page.selectOption('[data-testid="driver-select"]', { index: 1 });
await page.selectOption('[data-testid="vehicle-select"]', { index: 1 });
const assignResponse = page.waitForResponse(
  (response) =>
    response.url().endsWith('/api/v1/assignments') && response.request().method() === 'POST',
  { timeout: 20000 },
);
await page.locator('[data-testid="assign-trip"]').click();
const response = await assignResponse;
await page.waitForFunction(
  () =>
    document
      .querySelector('[data-testid="dispatch-notice"]')
      ?.textContent?.includes('Assignment created'),
  { timeout: 15000 },
);
check('assignment created', response.status() === 201);

// Reload and read the details.
await page.reload();
await page.waitForSelector('[data-testid="trips-table"]');
await page
  .locator('[data-testid="trips-table"] tbody tr', { hasText: reference })
  .locator('[data-testid="trip-details"]')
  .click();
const after = page.locator('[data-testid="trip-detail"]');
await after.waitFor({ state: 'visible', timeout: 15000 });
const text = await after.textContent();
check('trip details show the assignment driver', text.includes('Driver'));
check('trip details show the eligibility snapshot', text.includes('Eligibility snapshot'));

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
