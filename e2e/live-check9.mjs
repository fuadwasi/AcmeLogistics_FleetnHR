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
await page.fill('#email', 'hr@acme.example');
await page.fill('#password', 'Hr@12345');
await page.click('[data-testid="sign-in-submit"]');
await page.waitForURL(/\/dashboard/);

// Dashboard lists
await page.waitForSelector('text=Expiring documents', { timeout: 15000 });
check('dashboard shows expiring documents', await page.getByText('Expiring documents').isVisible());
check('dashboard shows pending letters', await page.getByText('Pending letters').isVisible());
check('dashboard shows dead letters', await page.getByText('Dead letters').isVisible());

// Rules + warnings
await page.goto('/rules');
await page.waitForSelector('[data-testid="rules-table"]', { timeout: 15000 });
check('rules page shows the warning section', await page.getByText('Warnings').first().isVisible());

await page.locator('[data-testid="new-warning"]').click();
await page.locator('#w-driver').selectOption({ index: 1 });
await page.fill('#w-reason', 'Live check warning');
await page.locator('[data-testid="save-warning"]').click();
await page.waitForSelector('[data-testid="rules-notice"]', { timeout: 15000 });
check('warning episode recorded from the UI', true);

const warningRow = page.locator('[data-testid="rules-table"] tbody tr', {
  hasText: 'Driver warning',
});
await warningRow.first().waitFor({ state: 'visible', timeout: 15000 });
await warningRow.locator('[data-testid="run-rule"]').click();
await page.waitForFunction(
  () => document.querySelector('[data-testid="rules-notice"]')?.textContent?.includes('issued'),
  { timeout: 30000 },
);
check(
  'warning rule run issues a letter',
  true,
  await page.locator('[data-testid="rules-notice"]').textContent(),
);

await warningRow.locator('[data-testid="rule-history"]').click();
await page.waitForSelector('[data-testid="versions-table"]', { timeout: 15000 });
check(
  'rule version history opens',
  true,
  await page.locator('[data-testid="versions-table"]').textContent(),
);
await page.getByRole('button', { name: 'Close', exact: true }).click();

// Templates
await page.goto('/templates');
await page.waitForSelector('[data-testid="templates-table"]', { timeout: 15000 });
const rows = await page.locator('[data-testid="templates-table"] tbody tr').count();
check('template list loads', rows > 0, `${rows} rows`);

const code = `LIVE-${Date.now().toString().slice(-6)}`;
await page.locator('[data-testid="new-template"]').click();
await page.fill('#t-code', code);
await page.selectOption('#t-language', 'en');
await page.fill('#t-subject', 'Live template check');
await page.fill('#t-body', 'Dear {{DriverName}}, this is a live check.');
await page.locator('[data-testid="save-template"]').click();
await page.waitForSelector('[data-testid="templates-notice"]', { timeout: 15000 });
const newRow = page.locator('[data-testid="templates-table"] tbody tr', { hasText: code });
await newRow.waitFor({ state: 'visible', timeout: 15000 });
await newRow.getByRole('button', { name: 'Approve' }).click();
await page.waitForFunction(
  () =>
    !document.querySelector('[data-testid="templates-notice"]')?.textContent?.includes('created'),
  { timeout: 15000 },
);
check(
  'template version created and approved',
  (await newRow.textContent()).includes('approved'),
  code,
);

// Letters + print
await page.goto('/letters');
await page.waitForSelector('[data-testid="letters-table"]', { timeout: 15000 });
const letterRows = await page.locator('[data-testid="letters-table"] tbody tr').count();
check('letters list has the warning letter', letterRows > 0, `${letterRows} rows`);
await page.getByRole('button', { name: 'Open' }).first().click();
await page.waitForSelector('[data-testid="letter-detail"]', { timeout: 15000 });
await page.locator('[data-testid="print-letter"]').click();
const frame = page.locator('iframe[title="Print view"]');
await frame.waitFor({ state: 'visible', timeout: 15000 });
check('print view opens', (await frame.getAttribute('src'))?.startsWith('blob:') ?? false);

await browser.close();

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length === 0 ? 0 : 1);
