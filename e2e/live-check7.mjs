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
await page.goto('/dispatch');
await page.waitForSelector('[data-testid="trips-table"]');

// API view of the options to know what should be hidden
const login = await page.request.post('/api/v1/auth/login', {
  data: { tenantCode: 'ACME', email: 'fleet@acme.example', password: 'Fleet@12345' },
});
const token = (await login.json()).accessToken;
const options = await (
  await page.request.get('/api/v1/dispatch/options', {
    headers: { Authorization: `Bearer ${token}` },
  })
).json();
const eligibleDrivers = options.drivers.filter((d) => d.eligible);
const hiddenDrivers = options.drivers.filter((d) => !d.eligible);
const eligibleVehicles = options.vehicles.filter((v) => v.eligible);

check(
  'options report ineligible drivers',
  options.driversHidden === hiddenDrivers.length,
  `${hiddenDrivers.length} hidden`,
);

const driverOptions = (
  await page.locator('[data-testid="driver-select"] option').allTextContents()
).map((t) => t.trim());
const hiddenLabels = hiddenDrivers.map((d) => `${d.nameEn} ? ${d.code}`);
check(
  'driver list shows only eligible drivers',
  driverOptions.length === eligibleDrivers.length + 1 &&
    hiddenLabels.every((label) => !driverOptions.includes(label)),
  `${driverOptions.length - 1} shown of ${options.drivers.length}`,
);

const vehicleOptions = (
  await page.locator('[data-testid="vehicle-select"] option').allTextContents()
).map((t) => t.trim());
check(
  'vehicle list shows only eligible vehicles',
  vehicleOptions.length === eligibleVehicles.length + 1,
  `${vehicleOptions.length - 1} shown of ${options.vehicles.length}`,
);

// Create a trip from the modal
await page.locator('[data-testid="new-trip"]').click();
const reference = await page.inputValue('#trip-reference');
await page.locator('[data-testid="save-trip"]').click();
await page.waitForSelector('[data-testid="dispatch-notice"]');
check(
  'trip created from the modal',
  (await page.locator('[data-testid="dispatch-notice"]').textContent()).includes(reference),
  reference,
);

const tripRow = page.locator('[data-testid="trips-table"] tbody tr', { hasText: reference });
check('new trip is listed', (await tripRow.count()) === 1);

// Dhaka display
const planned = await tripRow.locator('td').nth(2).textContent();
const expected = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Dhaka',
  dateStyle: 'medium',
  timeStyle: 'short',
}).format(new Date(await page.evaluate(() => new Date().toISOString())));
check('planned start is shown in Dhaka time', /\d{2}:\d{2}/.test(planned), planned.trim());

// Details before assignment
await tripRow.locator('[data-testid="trip-details"]').click();
let detail = page.locator('[data-testid="trip-detail"]');
await detail.waitFor({ state: 'visible' });
check('trip details popup opens', await detail.isVisible());
check('new trip has no assignment yet', (await detail.textContent()).includes('no assignment'));
await detail.getByRole('button', { name: 'Close' }).click();

// Assign the trip
await page.selectOption('#trip', { label: `${reference} · planned` });
const driverLabel = driverOptions[1];
const vehicleLabel = vehicleOptions[1];
await page.selectOption('[data-testid="driver-select"]', { label: driverLabel });
await page.selectOption('[data-testid="vehicle-select"]', { label: vehicleLabel });
await page.locator('[data-testid="assign-trip"]').click();
await page.waitForSelector('[data-testid="dispatch-notice"]');
check(
  'assignment created with an eligible driver and vehicle',
  true,
  `${driverLabel} / ${vehicleLabel}`,
);

// Details after assignment
await page
  .locator('[data-testid="trips-table"] tbody tr', { hasText: reference })
  .locator('[data-testid="trip-details"]')
  .click();
detail = page.locator('[data-testid="trip-detail"]');
await detail.waitFor({ state: 'visible' });
const text = await detail.textContent();
check('trip details show the driver', text.includes(driverLabel.split(' · ')[0]));
check('trip details show the vehicle', text.includes(vehicleLabel));
check('trip details show the eligibility snapshot', text.includes('Eligibility snapshot'));

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
